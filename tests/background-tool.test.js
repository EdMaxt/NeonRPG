// Herramienta del background: fija, única posible o elegida en el selector
'use strict';

const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');

describe('Herramienta del background', () => {
  let t;
  afterEach(() => t?.close());

  const clearChecks = () => t.form.querySelectorAll('input[type=checkbox]').forEach((c) => { c.checked = false; });
  const toolSelect = () => t.document.getElementById('backgroundTool');
  const options = () => Array.from(toolSelect().options).map((o) => o.value).filter(Boolean);
  const hidden = () => toolSelect().closest('label').hidden;
  const lines = () => t.field('Equipment').value.split('\n').filter(Boolean);
  const choices = (name) => JSON.parse(JSON.stringify(
    t.app('(n) => backgroundToolChoices(appState.gameData.backgrounds.find((b) => b.name === n))')(name)));

  test('las opciones salen del texto del libro, en su orden', async () => {
    t = await loadApp();
    assert.deepEqual(choices('Agent'), ['Bypass Tools', "Infiltrator's Kit"]);
    assert.deepEqual(choices('Scavenger'), ['Bypass Tools', "Engineer's Tools", "Mechanic's Tools"]);
    assert.deepEqual(choices('Techie'), ['Bypass Tools', 'Electronics Tools', "Engineer's Tools", 'Spiking Deck']);
    assert.deepEqual(choices('Survivalist'), ['Navigation Tools', 'Pharma Kit']);
    assert.deepEqual(choices('Corpo'), ["Forger's Kit", 'Game Set']);
    // "one kind of Crafter's Tools" → las 12 herramientas de artesano
    const crafter = JSON.parse(JSON.stringify(t.app("appState.gameData.tool_categories[\"Crafter's Tools\"]")));
    assert.deepEqual(choices('Adherent'), crafter);
    assert.deepEqual(choices('Artist'), [...crafter, "Musician's Instrument"]);
    // "(or choose your own)" → cualquier herramienta
    assert.equal(choices('Scientist').length, t.app('appState.gameData.tools.length'));
    // Fija: no hay nada que elegir
    assert.deepEqual(choices('Explorer'), []);
  });

  test('todos los backgrounds tienen herramienta fija, única o al menos dos opciones', async () => {
    t = await loadApp();
    const names = JSON.parse(JSON.stringify(t.app('appState.gameData.backgrounds.map((b) => b.name)')));
    for (const name of names) {
      const bg = t.app(`appState.gameData.backgrounds.find((b) => b.name === ${JSON.stringify(name)})`);
      const n = choices(name).length;
      assert.ok(bg.tool_fixed || n >= 1, `${name}: sin herramienta reconocida en "${bg.tool}"`);
    }
  });

  test('el selector se oculta si la herramienta es fija o única', async () => {
    t = await loadApp();
    t.set('Background', 'Explorer');
    assert.ok(hidden());
    t.set('Background', 'Aristocrat'); // solo Game Set
    assert.ok(hidden());
    t.set('Background', 'Agent');
    assert.ok(!hidden());
    assert.deepEqual(options(), ['Bypass Tools', "Infiltrator's Kit"]);
  });

  test('una herramienta única se marca sola', async () => {
    t = await loadApp();
    clearChecks();
    t.set('Background', 'Aristocrat');
    assert.deepEqual(t.checked('Tool Proficiencies'), ['Game Set']);
  });

  test('elegir herramienta la marca; cambiarla quita la anterior y respeta lo marcado a mano', async () => {
    t = await loadApp();
    clearChecks();
    t.checkbox('Tool Proficiencies', 'Pharma Kit').checked = true; // a mano
    t.set('Background', 'Agent');
    assert.deepEqual(t.checked('Tool Proficiencies'), ['Pharma Kit']);
    t.set('Background Tool', "Infiltrator's Kit");
    assert.ok(t.checked('Tool Proficiencies').includes("Infiltrator's Kit"));
    t.set('Background Tool', 'Bypass Tools');
    assert.ok(t.checked('Tool Proficiencies').includes('Bypass Tools'));
    assert.ok(!t.checked('Tool Proficiencies').includes("Infiltrator's Kit"));
    t.set('Background Tool', '');
    assert.deepEqual(t.checked('Tool Proficiencies'), ['Pharma Kit']);
  });

  test('cambiar de background mantiene la herramienta si también está en el nuevo', async () => {
    t = await loadApp();
    clearChecks();
    t.set('Background', 'Scavenger');
    t.set('Background Tool', "Engineer's Tools");
    t.set('Background', 'Spacer'); // Engineer's, Mechanic's o Navigation
    assert.equal(toolSelect().value, "Engineer's Tools");
    assert.deepEqual(t.checked('Tool Proficiencies'), ["Engineer's Tools"]);
    t.set('Background', 'Agent'); // no la tiene
    assert.equal(toolSelect().value, '');
    assert.deepEqual(t.checked('Tool Proficiencies'), []);
  });

  test('el equipo A usa la herramienta elegida en lugar de "(same as above)"', async () => {
    t = await loadApp();
    t.field('Equipment').value = '';
    t.set('Background', 'Techie');
    t.set('Background Equipment', 'A');
    assert.ok(lines().includes('One tool (background tool)'));
    t.set('Background Tool', 'Spiking Deck');
    assert.ok(lines().includes('Spiking Deck'));
    assert.ok(!lines().some((l) => /background tool/.test(l)));
    t.set('Background', 'Aristocrat'); // única: Game Set
    assert.ok(lines().includes('Game Set'));
    assert.ok(!lines().includes('Spiking Deck'));
  });

  test('la herramienta elegida se recuerda al recargar', async () => {
    t = await loadApp();
    clearChecks();
    t.set('Background', 'Survivalist');
    t.set('Background Tool', 'Pharma Kit');
    await t.flushDraft();
    const draft = t.draft();
    assert.equal(draft['Background Tool'], 'Pharma Kit');
    t.close();

    t = await loadApp({ storage: { neonOdysseyDraft: JSON.stringify(draft) } });
    assert.equal(toolSelect().value, 'Pharma Kit');
    assert.ok(!hidden());
    t.set('Background Tool', 'Navigation Tools');
    assert.ok(t.checked('Tool Proficiencies').includes('Navigation Tools'));
    assert.ok(!t.checked('Tool Proficiencies').includes('Pharma Kit'));
  });

  test('exportar e importar conserva la herramienta elegida', async () => {
    t = await loadApp();
    t.set('Background', 'Corpo');
    t.set('Background Tool', 'Game Set');
    t.set('Character Name', 'Importado');
    const data = t.app("JSON.parse(JSON.stringify(collectFormValues(document.getElementById('sheetForm'))))");
    assert.equal(data['Background Tool'], 'Game Set');
    t.close();

    t = await loadApp();
    t.app('importCharacter')(new t.window.File([JSON.stringify(data)], 'pj.json', { type: 'application/json' }));
    for (let i = 0; i < 100 && t.field('Character Name').value !== 'Importado'; i++) await new Promise((r) => setTimeout(r, 20));
    assert.equal(t.field('Character Name').value, 'Importado');
    assert.equal(toolSelect().value, 'Game Set');
    assert.ok(t.checked('Tool Proficiencies').includes('Game Set'));
  });
});
