// Mapeo formulario → campos de la plantilla PDF v0.2, comprobado sobre el PDF generado.
// Los nombres de los campos del PDF son posicionales (p. ej. "Score STR 1" es DEX);
// las expectativas de aquí se comprobaron renderizando la hoja.
'use strict';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, PDFLib, ROOT } = require('./helpers/load-app');
const fs = require('node:fs');
const path = require('node:path');

describe('PDF: mapeo de campos', () => {
  let t;
  let pdf;

  before(async () => {
    t = await loadApp();
    t.set('Character Name', 'Vex Nova');
    t.set('Player', 'Tester');
    t.set('Class', 'Soldier');
    t.set('Level', '5'); // PB +3
    t.set('Score STR', '16');
    t.set('Score DEX', '14');
    t.set('Score CON', '12');
    t.set('Score INT', '18');
    t.set('Score WIS', '13');
    t.set('Score CHA', '8');
    t.field('Ability Save DEX').checked = true;
    t.checkbox('Skill Proficiency', 'Perception').checked = true;
    t.checkbox('Skill Expertise', 'Perception').checked = true;
    t.checkbox('Skill Proficiency', 'Acrobatics').checked = true;
    t.set('Spellcasting Ability', 'INT');
    t.set('Credits', '1500');
    t.set('Lifestyle', 'Modest');
    t.set('Galactic Notes', 'Debe dinero a un sindicato');
    t.set('Notes', 'Notas generales');
    t.set('Attack Name', 'Blast Pistol');
    t.set('Attack Ammo', '12');
    t.recalc();

    const container = t.document.getElementById('spells-container');
    while (container.querySelectorAll('.spell-row').length < 6) t.app('addSpellSlot()');
    // Las filas vacías se compactan: se rellenan las seis para comprobar el orden
    for (let i = 1; i <= 6; i++) t.set(`Spell Name ${i}`, i === 1 ? 'Spark' : i === 6 ? 'Sexto conjuro' : `Conjuro ${i}`);

    pdf = await t.generatePdf();
  });
  after(() => t?.close());

  test('datos básicos', () => {
    assert.equal(pdf.text('Character Name'), 'Vex Nova');
    assert.equal(pdf.text('Player'), 'Tester');
    assert.equal(pdf.text('Class'), 'Soldier');
    assert.equal(pdf.text('HD Max'), '5d10');
  });

  test('puntuaciones y modificadores van a su característica (orden STR…CHA)', () => {
    assert.equal(pdf.text('Score STR'), '16');
    assert.equal(pdf.text('Score STR 1'), '14'); // DEX
    assert.equal(pdf.text('Score STR 3'), '18'); // INT
    assert.equal(pdf.text('Mod STR'), '+3');
    assert.equal(pdf.text('Mod STR 5'), '-1'); // CHA
  });

  test('salvación competente: casilla marcada y PB sumado', () => {
    assert.equal(pdf.isChecked('Ability Save 1'), true); // DEX
    assert.equal(pdf.isChecked('Ability Save 3'), false); // INT (Soldier ya trae STR y CON)
    assert.equal(pdf.text('Save STR 1'), '+5'); // DEX +2 + PB 3
  });

  test('PB y Passive Perception', () => {
    assert.equal(pdf.text('Score STR 6'), '+3');
    assert.equal(pdf.text('Score STR 7'), String(10 + 1 + 2 * 3)); // WIS +1, Expertise
  });

  test('skills: casilla de competencia, casilla de Expertise y modificador en su fila', () => {
    assert.equal(pdf.isChecked('Skills 12'), true); // Perception
    assert.equal(pdf.isChecked('Skills 32'), true); // Expertise de Perception
    assert.equal(pdf.isChecked('Skills'), true); // Acrobatics
    assert.equal(pdf.isChecked('Skills 20'), false); // Acrobatics sin Expertise
    assert.equal(pdf.text('Skill 15'), '+7'); // Perception: WIS +1 + 2×PB
    assert.equal(pdf.text('Skill 1'), '+5'); // Acrobatics: DEX +2 + PB
    assert.equal(pdf.text('Skill'), '+1'); // Animal Handling: WIS +1
  });

  test('conjuros: CD sin signo, habilidad marcada y filas en orden visual', () => {
    assert.equal(pdf.text('Spell Save DC'), '15');
    assert.equal(pdf.isChecked('Spellcasting Ability 1'), true); // INT
    assert.equal(pdf.isChecked('Spellcasting Ability 3'), false); // CHA
    assert.equal(pdf.text('Spell Name 1'), 'Spark');
    assert.equal(pdf.text('Spell Name 7'), 'Sexto conjuro'); // la 6.ª fila visual es el campo 7
  });

  test('ataques: munición en la columna AMMO', () => {
    assert.equal(pdf.text('Attack Name'), 'Blast Pistol');
    assert.equal(pdf.text('Attack Notes 10'), '12');
  });

  test('créditos en el rombo, lifestyle y notas en sus cajas', () => {
    assert.equal(pdf.text('Notes'), '1500');
    assert.equal(pdf.text('Lifestyle'), 'Lifestyle: Modest\nDebe dinero a un sindicato');
    assert.equal(pdf.text('Feats and Professions 1'), 'Notas generales');
  });

  test('competencias de clase: categoría completa resumida', () => {
    assert.equal(pdf.text('Weapon Proficiencies'), 'Simple weapons, Martial weapons');
    assert.equal(pdf.isChecked('Armor Proficiency 3'), true); // Heavy
  });

  test('todos los campos que produce buildPdfValues existen en la plantilla', async () => {
    const values = t.app("buildPdfValues(collectFormValues(document.getElementById('sheetForm')))");
    const template = await PDFLib.PDFDocument.load(fs.readFileSync(path.join(ROOT, 'template.pdf')));
    const names = new Set(template.getForm().getFields().map((f) => f.getName()));
    const missing = Object.keys(values).filter((n) => !names.has(n));
    assert.deepEqual(missing, []);
  });

  test('las dos copias de la plantilla son idénticas', () => {
    const a = fs.readFileSync(path.join(ROOT, 'template.pdf'));
    const b = fs.readFileSync(path.join(ROOT, 'static', 'template.pdf'));
    assert.ok(a.equals(b), 'template.pdf y static/template.pdf difieren');
  });

  test('sin errores en consola', () => {
    assert.deepEqual(t.errors, []);
  });
});

describe('PDF: aplanado', () => {
  test('con "Generar PDF sin editar" el PDF no tiene campos y conserva las 4 páginas', async () => {
    const t = await loadApp();
    try {
      t.set('Character Name', 'Flat');
      t.document.getElementById('flattenPDF').checked = true;
      const pdf = await t.generatePdf();
      assert.equal(pdf.fieldCount(), 0);
      assert.equal(pdf.doc.getPageCount(), 4);
      assert.deepEqual(t.errors, []);
    } finally {
      t.close();
    }
  });
});
