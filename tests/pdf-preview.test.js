// Vista previa del PDF: "Generar PDF" abre un diálogo y la descarga se hace desde ahí
'use strict';

const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');

describe('Vista previa del PDF', () => {
  let t;
  afterEach(() => t?.close());

  const $ = (id) => t.document.getElementById(id);
  const click = (id) => $(id).dispatchEvent(new t.window.MouseEvent('click', { bubbles: true }));
  const isOpen = () => $('pdfPreview').hasAttribute('open');

  test('generar el PDF abre la vista previa sin descargar nada', async () => {
    t = await loadApp();
    t.set('Character Name', 'Vex Nova');
    await t.generatePdf();
    assert.ok(isOpen(), 'el diálogo está abierto');
    assert.deepEqual(t.downloads, []);
    const url = t.blobs.created.at(-1);
    assert.equal($('pdfPreviewFrame').getAttribute('src'), `${url}#view=FitH`);
    assert.equal($('pdfPreviewFrame').hidden, false);
    assert.equal($('pdfPreviewNoViewer').hidden, true);
    assert.equal($('pdfPreviewName').textContent, 'Vex_Nova_Neon_Odyssey.pdf');
    assert.equal($('pdfPreviewOpen').getAttribute('href'), url);
  });

  test('"Descargar" baja el PDF previsualizado con su nombre', async () => {
    t = await loadApp();
    t.set('Character Name', 'Vex Nova');
    await t.generatePdf();
    const url = t.blobs.created.at(-1);
    click('pdfPreviewDownload');
    assert.deepEqual(t.downloads, [{ href: url, download: 'Vex_Nova_Neon_Odyssey.pdf' }]);
    assert.ok(isOpen(), 'el diálogo sigue abierto tras descargar');
  });

  test('"Cerrar" cierra el diálogo, vacía el visor y libera la URL', async () => {
    t = await loadApp();
    await t.generatePdf();
    const url = t.blobs.created.at(-1);
    click('pdfPreviewClose');
    assert.ok(!isOpen());
    assert.equal($('pdfPreviewFrame').getAttribute('src'), 'about:blank');
    await new Promise((r) => setTimeout(r, 1100)); // se libera con un pequeño retraso
    assert.ok(t.blobs.revoked.includes(url));
    click('pdfPreviewDownload'); // ya no hay PDF que descargar
    assert.deepEqual(t.downloads, []);
  });

  test('generar otra vez sustituye el PDF y libera el anterior', async () => {
    t = await loadApp();
    await t.generatePdf();
    const first = t.blobs.created.at(-1);
    t.set('Character Name', 'Segundo');
    await t.generatePdf();
    const second = t.blobs.created.at(-1);
    assert.notEqual(first, second);
    assert.equal($('pdfPreviewName').textContent, 'Segundo_Neon_Odyssey.pdf');
    await new Promise((r) => setTimeout(r, 1100));
    assert.ok(t.blobs.revoked.includes(first));
    assert.ok(!t.blobs.revoked.includes(second));
  });

  test('sin visor de PDF integrado: oculta el visor y ofrece descargar o abrir', async () => {
    t = await loadApp();
    Object.defineProperty(t.window.navigator, 'pdfViewerEnabled', { value: false, configurable: true });
    await t.generatePdf();
    assert.ok(isOpen());
    assert.equal($('pdfPreviewFrame').hidden, true);
    assert.equal($('pdfPreviewNoViewer').hidden, false);
    assert.ok($('pdfPreview').classList.contains('no-viewer'));
    assert.equal($('pdfPreviewOpen').getAttribute('href'), t.blobs.created.at(-1));
  });
});
