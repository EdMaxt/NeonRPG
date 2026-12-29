// Equipo inicial de la clase: opciones A–D del libro v0.2 volcadas a Equipment y Credits
'use strict';

const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');

const CRYPTIST_A = [
  'Light Armor', 'Combat Knife', 'Light Pistol', '25 Bullets', 'Power Cell', 'Datapad (occult lore)',
  'Magazine', 'Occult Focus (crystal) or Hypertech Component Pack', "Academic's Pack",
];

const waitFor = async (cond, ms = 2000) => {
  for (let i = 0; i < ms / 10 && !cond(); i++) await new Promise((r) => setTimeout(r, 10));
  assert.ok(cond(), 'tiempo de espera agotado');
};

describe('Equipo inicial de la clase', () => {
  let t;
  afterEach(() => t?.close());

  const lines = () => t.field('Equipment').value.split('\n').filter(Boolean);
  const options = () => Array.from(t.field('Class Equipment').options).map((o) => [o.value, o.textContent]);
  const choose = (cls, option) => {
    if (cls !== undefined) t.set('Class', cls);
    if (option !== undefined) t.set('Class Equipment', option);
  };

  test('el selector ofrece las opciones de la clase elegida', async () => {
    t = await loadApp();
    assert.deepEqual(options(), [['', '— Seleccionar clase primero —']]);
    choose('Soldier');
    assert.deepEqual(options(), [
      ['', '— Elegir A, B, C, D —'],
      ['A', 'Opción A (objetos + dinero)'],
      ['B', 'Opción B (objetos + dinero)'],
      ['C', 'Opción C (objetos + dinero)'],
      ['D', 'Opción D (solo dinero)'],
    ]);
    choose('Cryptist');
    assert.deepEqual(options().map(([v]) => v), ['', 'A', 'B']);
  });

  test('lee el formato del libro: "and $600", "Pack and $220" y "choose X or Y"', async () => {
    t = await loadApp();
    const parse = (s) => JSON.parse(JSON.stringify(t.app('parseBackgroundEquipment')(s)));
    assert.deepEqual(parse('Shotgun, Magazine, Outrunner\'s Pack and $220'), {
      items: ['Shotgun', 'Magazine', "Outrunner's Pack"], money: 220,
    });
    assert.deepEqual(parse('Combat Knife, choose Artist\'s Supplies or Musician\'s Instrument, and $760'), {
      items: ['Combat Knife', "Artist's Supplies or Musician's Instrument"], money: 760,
    });
    assert.deepEqual(parse('$11,000'), { items: [], money: 11000 });
  });

  test('las 13 clases tienen equipo y cada opción da objetos o dinero', async () => {
    t = await loadApp();
    const all = JSON.parse(JSON.stringify(t.app(
      'Object.keys(appState.coreTraits).map(c => [c, classEquipmentOptions(c).map(o => parseBackgroundEquipment(o.text))])',
    )));
    assert.equal(all.length, 13);
    for (const [cls, opts] of all) {
      assert.ok(opts.length >= 2, `${cls}: al menos dos opciones`);
      for (const o of opts) {
        assert.ok(o.money > 0, `${cls}: cada opción trae dinero`);
        assert.ok(o.items.every((i) => !/^(and|choose)\s|\$/.test(i)), `${cls}: objetos limpios: ${o.items}`);
      }
    }
  });

  test('opción A: objetos a Equipment y dinero a Credits', async () => {
    t = await loadApp();
    choose('Cryptist', 'A');
    assert.deepEqual(lines(), CRYPTIST_A);
    assert.equal(t.field('Credits').value, '600');
  });

  test('cambiar de opción o de clase deshace lo anterior', async () => {
    t = await loadApp();
    choose('Cryptist', 'A');
    choose(undefined, 'B');
    assert.deepEqual(lines(), []);
    assert.equal(t.field('Credits').value, '4000');

    choose('Soldier'); // mantiene la letra B, con el equipo del Soldier
    assert.equal(t.field('Class Equipment').value, 'B');
    assert.ok(lines().includes('Breaker Sword'));
    assert.equal(t.field('Credits').value, '610');

    choose(undefined, 'C');
    choose('Cryptist'); // Cryptist no tiene opción C: se vacía y no queda nada del Soldier
    assert.equal(t.field('Class Equipment').value, '');
    assert.deepEqual(lines(), []);
    assert.equal(t.field('Credits').value, '0');
  });

  test('convive con el equipo del background y lo escrito a mano', async () => {
    t = await loadApp();
    t.set('Equipment', 'Mochila de la abuela');
    t.set('Background', 'Explorer');
    t.set('Background Equipment', 'A'); // +190
    choose('Cryptist', 'A'); // +600
    assert.equal(lines()[0], 'Mochila de la abuela');
    assert.ok(lines().includes('Spring Trap'));
    assert.ok(lines().includes("Academic's Pack"));
    assert.equal(t.field('Credits').value, '790');

    choose(undefined, ''); // quita solo lo de la clase
    assert.ok(lines().includes('Spring Trap'));
    assert.ok(!lines().includes("Academic's Pack"));
    assert.equal(lines()[0], 'Mochila de la abuela');
    assert.equal(t.field('Credits').value, '190');
  });

  test('se recuerda tras recargar: cambiar de opción deshace bien', async () => {
    t = await loadApp();
    choose('Cryptist', 'A');
    await t.flushDraft();
    const draft = t.draft();
    assert.deepEqual(draft._classApplied.credits, ['600']);
    t.close();

    t = await loadApp({ storage: { neonOdysseyDraft: JSON.stringify(draft) } });
    assert.equal(t.field('Class Equipment').value, 'A');
    assert.deepEqual(lines(), CRYPTIST_A);
    choose(undefined, 'B');
    assert.deepEqual(lines(), []);
    assert.equal(t.field('Credits').value, '4000');
  });

  test('importar un JSON no vuelve a añadir el equipo', async () => {
    t = await loadApp();
    t.set('Character Name', 'Importado');
    choose('Cryptist', 'A');
    const data = t.app("JSON.parse(JSON.stringify(collectFormValues(document.getElementById('sheetForm'))))");
    t.close();

    t = await loadApp();
    choose('Soldier', 'A'); // estado previo distinto antes de importar
    const file = new t.window.File([JSON.stringify(data)], 'pj.json', { type: 'application/json' });
    t.app('importCharacter')(file);
    await waitFor(() => t.field('Character Name').value === 'Importado');
    assert.equal(t.field('Class Equipment').value, 'A');
    assert.deepEqual(lines(), CRYPTIST_A);
    assert.equal(t.field('Credits').value, '600');
  });

  test('el PDF recibe el equipo y los créditos', async () => {
    t = await loadApp();
    choose('Cryptist', 'A');
    const pdf = await t.generatePdf();
    assert.equal(pdf.text('Equipment'), CRYPTIST_A.join('\n'));
    assert.equal(pdf.text('Notes'), '600'); // rombo de créditos
    assert.deepEqual(t.errors, []);
  });
});
