// Arnés de pruebas: carga index.html + static/app.js en jsdom, tal como los sirve GitHub Pages.
// - Los fetch() de la app leen los archivos del repo (game_data.json, core traits, template.pdf).
// - window.PDFLib es la misma pdf-lib que carga index.html desde el CDN (ver CDN_PDF_LIB_VERSION).
// - generatePDF() no descarga nada: se capturan los bytes del PDF que guarda.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const PDFLib = require('pdf-lib');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel));

/** Versión de pdf-lib que index.html carga del CDN (los tests deben usar la misma) */
const CDN_PDF_LIB_VERSION = read('index.html')
  .toString()
  .match(/pdf-lib\/(\d+\.\d+\.\d+)\/pdf-lib/)[1];

/**
 * Crea una página nueva con la app cargada y los datos del juego listos.
 * @param {object} [opts]
 * @param {object} [opts.storage] Entradas de localStorage antes de arrancar (simula una recarga)
 */
async function loadApp({ storage = {} } = {}) {
  // Sin <script>: app.js se evalúa a mano y pdf-lib viene de node_modules
  const html = read('index.html').toString().replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');

  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('error', (...args) => errors.push(args.map(String).join(' ')));
  virtualConsole.on('jsdomError', (e) => {
    // jsdom no implementa la navegación ni el layout: no son fallos de la app
    if (!/Not implemented/.test(e.message)) errors.push(e.message);
  });

  const dom = new JSDOM(html, {
    url: 'http://localhost/',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole,
  });
  const { window } = dom;

  window.localStorage.clear(); // cada prueba empieza sin borrador
  for (const [k, v] of Object.entries(storage)) window.localStorage.setItem(k, v);

  window.fetch = async (url) => {
    const rel = decodeURIComponent(new URL(url, 'http://localhost/').pathname).replace(/^\//, '');
    if (!fs.existsSync(path.join(ROOT, rel))) {
      return { ok: false, status: 404, json: async () => null, arrayBuffer: async () => null };
    }
    const buf = read(rel);
    return {
      ok: true,
      status: 200,
      json: async () => JSON.parse(buf.toString('utf8')),
      arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
    };
  };
  window.PDFLib = PDFLib;
  // URLs blob: se registran para comprobar que la app las libera
  const blobs = { created: [], revoked: [] };
  window.URL.createObjectURL = () => {
    const url = `blob:http://localhost/${blobs.created.length + 1}`;
    blobs.created.push(url);
    return url;
  };
  window.URL.revokeObjectURL = (url) => { blobs.revoked.push(url); };
  // Los clics en enlaces de descarga se registran en vez de navegar
  const downloads = [];
  window.HTMLAnchorElement.prototype.click = function () {
    if (this.hasAttribute('download')) downloads.push({ href: this.href, download: this.download });
  };
  window.HTMLElement.prototype.scrollIntoView = () => {};

  // Captura los bytes que generatePDF() guarda, en vez de descargarlos
  let lastPdf = null;
  const originalSave = PDFLib.PDFDocument.prototype.save;
  const capturingSave = async function (...args) {
    const bytes = await originalSave.apply(this, args);
    lastPdf = bytes;
    return bytes;
  };

  // Los const de nivel superior de app.js (appState, AutoCalc…) solo existen dentro de su
  // evaluación: un eval directo en ese mismo ámbito permite consultarlos desde los tests.
  window.eval(`${read('static/app.js').toString()}\n;window.__appEval = (expr) => eval(expr);`);
  const app = (expr) => window.__appEval(expr);

  // loadGameData() arranca al evaluar app.js: espera a que termine
  for (let i = 0; i < 200 && !app('appState.loaded'); i++) await new Promise((r) => setTimeout(r, 10));
  if (!app('appState.loaded')) throw new Error('La app no terminó de cargar los datos: ' + errors.join('\n'));

  const { document } = window;
  const form = document.getElementById('sheetForm');

  const helpers = {
    window,
    document,
    form,
    errors,
    app,
    blobs,
    downloads,
    field: (name) => form.querySelector(`[name="${name}"]`),
    /** Pone un valor y dispara input + change, como al escribir o elegir en la UI */
    set(name, value) {
      const el = helpers.field(name);
      if (!el) throw new Error(`No existe el campo "${name}"`);
      el.value = value;
      el.dispatchEvent(new window.Event('input', { bubbles: true }));
      el.dispatchEvent(new window.Event('change', { bubbles: true }));
      return el;
    },
    checkbox: (group, value) => form.querySelector(`input[name="${group}"][value="${value}"]`),
    check(group, value, checked = true) {
      const cb = helpers.checkbox(group, value);
      if (!cb) throw new Error(`No existe la casilla ${group} = ${value}`);
      cb.checked = checked;
      cb.dispatchEvent(new window.Event('change', { bubbles: true }));
      cb.dispatchEvent(new window.Event('input', { bubbles: true }));
    },
    checked: (group) => [...form.querySelectorAll(`input[name="${group}"]:checked`)].map((c) => c.value),
    recalc: () => app('AutoCalc.recalc()'),
    /** Genera el PDF con la función real de la app y lo devuelve cargado con pdf-lib */
    async generatePdf() {
      lastPdf = null;
      PDFLib.PDFDocument.prototype.save = capturingSave;
      try {
        await app('generatePDF()');
      } finally {
        PDFLib.PDFDocument.prototype.save = originalSave;
      }
      if (!lastPdf) throw new Error('generatePDF no produjo un PDF: ' + errors.join('\n'));
      const doc = await PDFLib.PDFDocument.load(lastPdf);
      const pdfForm = doc.getForm();
      return {
        doc,
        bytes: lastPdf,
        text: (name) => pdfForm.getTextField(name).getText() ?? '',
        isChecked: (name) => pdfForm.getCheckBox(name).isChecked(),
        fieldCount: () => pdfForm.getFields().length,
      };
    },
    draft: () => JSON.parse(window.localStorage.getItem('neonOdysseyDraft') || 'null'),
    /** Espera al guardado con retardo del borrador (debounce de 300 ms) */
    flushDraft: () => new Promise((r) => setTimeout(r, 350)),
    close: () => window.close(),
  };
  return helpers;
}

module.exports = { loadApp, CDN_PDF_LIB_VERSION, PDFLib, ROOT };
