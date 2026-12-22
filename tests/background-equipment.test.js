// Equipo inicial del background: opción A (objetos + dinero) u opción B (dinero)
'use strict';

const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');

const EXPLORER_A = [
  'Combat Knife', 'Power Cell', 'Navigation Tools', 'Breath Mask', 'Lighter', 'Med Pack',
  'Shelter Tent', 'Sleeping Bag', 'Spring Trap', 'Thermal Blanket', 'Trekking Clothes',
];

describe('Equipo del background', () => {
  let t;
  afterEach(() => t?.close());

  const lines = () => t.field('Equipment').value.split('\n').filter(Boolean);
  const choose = (bg, option) => {
    if (bg !== undefined) t.set('Background', bg);
    if (option !== undefined) t.set('Background Equipment', option);
  };

  test('separa objetos y dinero; las comas entre paréntesis no separan', async () => {
    t = await loadApp();
    const parse = (s) => JSON.parse(JSON.stringify(t.app('parseBackgroundEquipment')(s)));
    assert.deepEqual(parse('Pharma Kit, Datapad (anatomy, psychology, or robotics), Med Pack, $195'), {
      items: ['Pharma Kit', 'Datapad (anatomy, psychology, or robotics)', 'Med Pack'],
      money: 195,
    });
    assert.deepEqual(parse('$2,500'), { items: [], money: 2500 });
    assert.deepEqual(parse('One tool (same as above), Camera'), { items: ['One tool (background tool)', 'Camera'], money: 0 });
  });

  test('Equipment es un área de texto', async () => {
    t = await loadApp();
    assert.equal(t.field('Equipment').tagName, 'TEXTAREA');
  });

  test('opción A: objetos a Equipment (uno por línea) y dinero a Credits', async () => {
    t = await loadApp();
    choose('Explorer', 'A');
    assert.deepEqual(lines(), EXPLORER_A);
    assert.equal(t.field('Credits').value, '190');
  });

  test('pasar de A a B quita los objetos y cambia el dinero', async () => {
    t = await loadApp();
    choose('Explorer', 'A');
    choose(undefined, 'B');
    assert.deepEqual(lines(), []);
    assert.equal(t.field('Credits').value, '2500');
    choose(undefined, '');
    assert.equal(t.field('Credits').value, '0');
  });

  test('respeta lo escrito a mano en Equipment y el texto de Credits', async () => {
    t = await loadApp();
    t.set('Equipment', 'Mochila de la abuela');
    t.set('Credits', '1,000 cr');
    choose('Explorer', 'A');
    assert.deepEqual(lines(), ['Mochila de la abuela', ...EXPLORER_A]);
    assert.equal(t.field('Credits').value, '1190 cr');
    choose('Detective'); // mantiene la opción A, con el equipo del nuevo background
    assert.equal(lines()[0], 'Mochila de la abuela');
    assert.ok(lines().includes('Magnifying Lens'));
    assert.ok(!lines().includes('Spring Trap'));
    assert.equal(t.field('Credits').value, '1065 cr');
    choose('');
    assert.deepEqual(lines(), ['Mochila de la abuela']);
    assert.equal(t.field('Credits').value, '1000 cr');
  });

  test('si Credits no tiene número, no se toca y no se resta al cambiar', async () => {
    t = await loadApp();
    t.set('Credits', 'muchos');
    choose('Explorer', 'B');
    assert.equal(t.field('Credits').value, 'muchos');
    choose(undefined, 'A');
    assert.equal(t.field('Credits').value, 'muchos');
  });

  test('se recuerda tras recargar: cambiar de opción deshace bien', async () => {
    t = await loadApp();
    choose('Explorer', 'A');
    await t.flushDraft();
    const draft = t.draft();
    assert.deepEqual(draft._backgroundApplied.credits, ['190']);
    t.close();

    t = await loadApp({ storage: { neonOdysseyDraft: JSON.stringify(draft) } });
    assert.equal(t.field('Background Equipment').value, 'A');
    assert.deepEqual(lines(), EXPLORER_A);
    choose(undefined, 'B');
    assert.deepEqual(lines(), []);
    assert.equal(t.field('Credits').value, '2500');
  });

  test('el PDF recibe el equipo y los créditos', async () => {
    t = await loadApp();
    choose('Explorer', 'A');
    const pdf = await t.generatePdf();
    assert.equal(pdf.text('Equipment'), EXPLORER_A.join('\n'));
    assert.equal(pdf.text('Notes'), '190'); // rombo de créditos
  });
});
