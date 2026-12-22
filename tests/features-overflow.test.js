// Features and Traits: lo que no cabe en la caja de la pág. 1 continúa en la pág. 4
'use strict';

const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');

const MORE = '(continued on page 4)';
const CONT = 'Features and Traits (cont.)';
const words = (s) => s.replace(MORE, '').replace(CONT, '').split(/\s+/).filter(Boolean);
const longText = (n) => Array.from({ length: n }, (_, i) =>
  `Feature ${i + 1}: ` + 'Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor. '.repeat((i % 3) + 1).trim()
).join('\n');

describe('Features and Traits: desbordamiento a la página 4', () => {
  let t;
  afterEach(() => t?.close());

  test('el campo del formulario admite varios párrafos', async () => {
    t = await loadApp();
    assert.equal(t.field('Features and Traits').tagName, 'TEXTAREA');
  });

  test('texto corto: todo en la pág. 1 y la pág. 4 vacía', async () => {
    t = await loadApp();
    t.set('Features and Traits', 'Second Wind.\nFighting Style: Defense.');
    const pdf = await t.generatePdf();
    assert.equal(pdf.text('Features and Traits'), 'Second Wind.\nFighting Style: Defense.');
    assert.equal(pdf.text('Features and Traits 2'), '');
  });

  test('texto largo: se reparte sin perder ni repetir palabras, con notas de continuación', async () => {
    t = await loadApp();
    const text = longText(30);
    t.set('Features and Traits', text);
    const pdf = await t.generatePdf();
    const p1 = pdf.text('Features and Traits');
    const p4 = pdf.text('Features and Traits 2');

    assert.ok(p1.endsWith(MORE), 'la pág. 1 termina con la nota de continuación');
    assert.ok(p4.startsWith(CONT), 'la pág. 4 empieza con el encabezado de continuación');
    assert.deepEqual(words(`${p1}\n${p4}`), words(text));
    assert.ok(p1.split('\n').length > 5, 'la pág. 1 no queda casi vacía');
  });

  // Comprobación independiente: maqueta el resultado con el algoritmo de pdf-lib
  // (el que dibuja la apariencia) y cuenta las líneas que quedan dentro de la caja.
  const pdfLibFits = (PDFLib, field, font) => {
    const widget = field.acroField.getWidgets()[0];
    const rect = widget.getRectangle();
    const inset = (widget.getBorderStyle()?.getWidth() ?? 1) + 1;
    const bounds = { x: inset, y: inset, width: rect.width - 2 * inset, height: rect.height - 2 * inset };
    const lines = PDFLib.layoutMultilineText(field.getText(), {
      alignment: PDFLib.TextAlignment.Left, fontSize: 9, font, bounds,
    }).lines;
    return { total: lines.length, inside: lines.filter((l) => l.y >= bounds.y).length };
  };

  test('lo que queda en cada página cabe en su caja a 9 pt (según pdf-lib)', async () => {
    t = await loadApp();
    t.set('Features and Traits', longText(30));
    const pdf = await t.generatePdf();
    const { PDFLib } = t.window;
    const font = await pdf.doc.embedFont(PDFLib.StandardFonts.Helvetica);
    for (const name of ['Features and Traits', 'Features and Traits 2']) {
      const field = pdf.doc.getForm().getTextField(name);
      const { total, inside } = pdfLibFits(PDFLib, field, font);
      assert.equal(inside, total, `${name}: ${total - inside} líneas fuera de la caja`);
      assert.match(field.acroField.getDefaultAppearance(), /\b9 Tf/);
    }
  });

  test('la pág. 1 se llena: una línea más ya no cabría', async () => {
    t = await loadApp();
    t.set('Features and Traits', longText(30));
    const pdf = await t.generatePdf();
    const { PDFLib } = t.window;
    const font = await pdf.doc.embedFont(PDFLib.StandardFonts.Helvetica);
    const field = pdf.doc.getForm().getTextField('Features and Traits');
    field.setText(`${field.getText()}\nuna más`);
    const { total, inside } = pdfLibFits(PDFLib, field, font);
    assert.equal(total - inside, 1);
  });

  test('wrapLines parte igual que pdf-lib', async () => {
    t = await loadApp();
    const { PDFLib } = t.window;
    const doc = await PDFLib.PDFDocument.create();
    const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    const text = `${longText(12)}\n\nPárrafo tras línea vacía.\nPalabraLarguísimaSinEspaciosQueNoCabeEnLaCajaDeNingunaManeraPorqueEsDemasiadoLarga fin`;
    const ours = Array.from(t.app('wrapLines')(text, font, 9, 200), (l) => l.text);
    const theirs = PDFLib.layoutMultilineText(text, {
      alignment: PDFLib.TextAlignment.Left, fontSize: 9, font, bounds: { x: 0, y: 0, width: 200, height: 1e6 },
    }).lines.map((l) => l.text);
    assert.deepEqual(ours, theirs);
  });

  test('un párrafo enorme se parte por palabras entre las dos páginas, en poco tiempo', async () => {
    t = await loadApp();
    const text = Array.from({ length: 900 }, (_, i) => `w${i}`).join(' ');
    t.set('Features and Traits', text);
    const started = Date.now();
    const pdf = await t.generatePdf();
    const elapsed = Date.now() - started;
    assert.ok(elapsed < 4000, `generar el PDF tardó ${elapsed} ms`);
    const p1 = pdf.text('Features and Traits');
    const p4 = pdf.text('Features and Traits 2');
    assert.ok(p4.length > 0);
    assert.deepEqual(words(`${p1}\n${p4}`), words(text));
  });
});
