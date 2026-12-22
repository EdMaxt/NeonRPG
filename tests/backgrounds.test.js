// Backgrounds v0.2: marcas automáticas, deshacer al cambiar y persistencia en el borrador
'use strict';

const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');

describe('Backgrounds', () => {
  let t;
  afterEach(() => t?.close());

  const clearChecks = () => t.form.querySelectorAll('input[type=checkbox]').forEach((c) => { c.checked = false; });

  test('Explorer marca sus skills, feat y herramienta fijos y muestra el panel', async () => {
    t = await loadApp();
    clearChecks();
    t.set('Background', 'Explorer');
    assert.deepEqual(t.checked('Skill Proficiency'), ['Perception', 'Survival']);
    assert.deepEqual(t.checked('Feats and Professions'), ['Trailblazer']);
    assert.deepEqual(t.checked('Tool Proficiencies'), ['Navigation Tools']);
    const info = t.document.getElementById('backgroundInfo');
    assert.ok(info.classList.contains('visible'));
    assert.match(info.textContent, /Explorer/);
  });

  test('cambiar de background quita lo que marcó el anterior y respeta lo marcado a mano', async () => {
    t = await loadApp();
    clearChecks();
    t.set('Background', 'Explorer');
    t.checkbox('Skill Proficiency', 'Stealth').checked = true; // a mano
    t.set('Background', 'Detective');
    assert.ok(!t.checked('Skill Proficiency').includes('Perception'));
    assert.ok(!t.checked('Skill Proficiency').includes('Survival'));
    assert.ok(t.checked('Skill Proficiency').includes('Stealth'));
    assert.ok(!t.checked('Feats and Professions').includes('Trailblazer'));
    assert.ok(!t.checked('Tool Proficiencies').includes('Navigation Tools'));
  });

  test('una skill que ya estaba marcada no se desmarca al quitar el background', async () => {
    t = await loadApp();
    clearChecks();
    t.checkbox('Skill Proficiency', 'Perception').checked = true; // ya la tenía (p. ej. por la clase)
    t.set('Background', 'Explorer');
    t.set('Background', '');
    assert.ok(t.checked('Skill Proficiency').includes('Perception'));
    assert.ok(!t.checked('Skill Proficiency').includes('Survival'));
  });

  test('lo que marcó el background se recuerda tras recargar la página', async () => {
    t = await loadApp();
    clearChecks();
    t.set('Background', 'Explorer');
    t.checkbox('Skill Proficiency', 'Stealth').checked = true;
    t.field('Character Name').dispatchEvent(new t.window.Event('input', { bubbles: true }));
    await t.flushDraft();
    const draft = t.draft();
    assert.deepEqual(draft._backgroundApplied, {
      skills: ['Perception', 'Survival'],
      feats: ['Trailblazer'],
      tools: ['Navigation Tools'],
      equipment: [],
      credits: [],
    });
    t.close();

    // "Recarga": página nueva con el mismo borrador
    t = await loadApp({ storage: { neonOdysseyDraft: JSON.stringify(draft) } });
    assert.equal(t.field('Background').value, 'Explorer');
    t.set('Background', 'Detective');
    assert.deepEqual(t.checked('Skill Proficiency').filter((s) => ['Perception', 'Survival', 'Stealth'].includes(s)), ['Stealth']);
    assert.ok(!t.checked('Tool Proficiencies').includes('Navigation Tools'));
  });

  test('un borrador antiguo sin _backgroundApplied carga sin errores', async () => {
    t = await loadApp({ storage: { neonOdysseyDraft: JSON.stringify({ 'Character Name': 'Viejo', Background: 'Explorer' }) } });
    assert.equal(t.field('Character Name').value, 'Viejo');
    assert.deepEqual(JSON.parse(t.app('JSON.stringify(backgroundApplied)')), { skills: [], feats: [], tools: [], equipment: [], credits: [] });
    assert.deepEqual(t.errors, []);
  });

  test('el PDF lleva el background como primera línea de Features and Traits', async () => {
    t = await loadApp();
    t.set('Background', 'Explorer');
    t.set('Features and Traits', 'Second Wind');
    const pdf = await t.generatePdf();
    assert.equal(pdf.text('Features and Traits'), 'Background: Explorer\nSecond Wind');
  });
});
