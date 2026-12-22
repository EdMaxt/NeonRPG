// Exportar → limpiar → importar devuelve el mismo personaje
'use strict';

const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');

const waitFor = async (cond, ms = 2000) => {
  for (let i = 0; i < ms / 10 && !cond(); i++) await new Promise((r) => setTimeout(r, 10));
  assert.ok(cond(), 'tiempo de espera agotado');
};

describe('Exportar / importar JSON', () => {
  let t;
  afterEach(() => t?.close());

  test('ida y vuelta sin diferencias', async () => {
    t = await loadApp();
    t.set('Character Name', 'Round Trip');
    t.set('Class', 'Machinist');
    t.set('Level', '3');
    t.set('Score INT', '17');
    t.set('Background', 'Explorer');
    t.checkbox('Skill Expertise', 'Perception').checked = true;
    t.checkbox('Languages', t.form.querySelector('input[name="Languages"]').value).checked = true;
    t.set('Features and Traits', 'Uno\nDos');
    t.set('Attack Name', 'Arco');
    t.set('Attack Ammo', '20');
    t.set('Credits', '300');
    t.recalc();

    const collect = () => t.app("JSON.parse(JSON.stringify(collectFormValues(document.getElementById('sheetForm'))))");
    const before = collect();

    // Limpia el formulario
    t.form.querySelectorAll('input[type=checkbox]').forEach((c) => { c.checked = false; });
    t.form.querySelectorAll('input:not([type=checkbox]), textarea').forEach((el) => { el.value = ''; });
    assert.notDeepEqual(collect(), before);

    const file = new t.window.File([JSON.stringify(before)], 'pj.json', { type: 'application/json' });
    t.app('importCharacter')(file);
    await waitFor(() => t.field('Character Name').value === 'Round Trip');

    assert.deepEqual(collect(), before);
    assert.deepEqual(t.errors, []);
  });

  test('un JSON inválido no rompe la app', async () => {
    t = await loadApp();
    const file = new t.window.File(['{no es json'], 'roto.json', { type: 'application/json' });
    t.app('importCharacter')(file);
    await waitFor(() => /Error al importar/.test(t.document.getElementById('toast')?.textContent || ''));
    assert.ok(t.form);
  });
});
