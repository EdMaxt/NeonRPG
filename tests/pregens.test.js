// Personajes completos: los 6 pregens oficiales del VIP Playtest (nivel 3) se crean en la
// app y se comparan con su hoja oficial. Los datos y las excepciones documentadas están en
// tests/fixtures/pregens-v01.js.
'use strict';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const PREGENS = require('./fixtures/pregens-v01');
const { SKILLS } = PREGENS;

const ABILITIES = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];

/** Valor que debe dar la app: el de la excepción documentada o el de la hoja. */
function expected(pc, key, sheetValue) {
  const ex = pc.exceptions[key];
  if (ex) {
    assert.notEqual(String(ex.app), String(sheetValue), `${pc.name}: la excepción "${key}" ya coincide con la hoja; sobra`);
    return ex.app;
  }
  return sheetValue;
}

for (const pc of PREGENS) {
  describe(`Pregen: ${pc.name} (${pc.className} nv. ${pc.level})`, () => {
    let t;
    let pdf;

    before(async () => {
      t = await loadApp();
      t.set('Character Name', pc.name);
      t.set('Class', pc.className);
      t.set('Level', String(pc.level));
      for (const a of ABILITIES) t.set(`Score ${a}`, String(pc.scores[a]));
      t.field('Armor Type').value = pc.armorType;

      // Las skills de la hoja sustituyen a las que la clase haya marcado sola
      for (const cb of t.document.querySelectorAll('input[name="Skill Proficiency"], input[name="Skill Expertise"]')) cb.checked = false;
      for (const s of pc.skillProf) t.checkbox('Skill Proficiency', s).checked = true;
      for (const s of pc.skillExp) {
        t.checkbox('Skill Proficiency', s).checked = true;
        t.checkbox('Skill Expertise', s).checked = true;
      }
      t.recalc();
      pdf = await t.generatePdf();
    });
    after(() => t?.close());

    test('la clase marca sola las salvaciones de la hoja', () => {
      const marked = ABILITIES.filter((a) => t.field(`Ability Save ${a}`).checked);
      assert.deepEqual(marked, pc.saveProf);
    });

    test('bonificador de competencia', () => {
      assert.equal(t.document.getElementById('profBonusValue').textContent, `+${pc.sheet.pb}`);
    });

    test('Puntos de Golpe máximos', () => {
      assert.equal(t.field('HP Max').value, String(expected(pc, 'hp', pc.sheet.hp)));
    });

    test('salvaciones', () => {
      const got = Object.fromEntries(ABILITIES.map((a) => [a, t.field(`Save ${a}`).value]));
      const want = Object.fromEntries(ABILITIES.map((a) => [a, expected(pc, `save:${a}`, pc.sheet.saves[a])]));
      assert.deepEqual(got, want);
    });

    test('las 20 skills en el PDF', () => {
      const fieldOf = t.app('(s) => "Skill" + pdfSuffix(PDF_SKILL_MOD_FIELDS[PDF_SKILLS.findIndex(([n]) => n === s)])');
      const got = Object.fromEntries(SKILLS.map((s) => [s, pdf.text(fieldOf(s))]));
      const want = Object.fromEntries(SKILLS.map((s) => [s, expected(pc, `skill:${s}`, pc.sheet.skills[s])]));
      assert.deepEqual(got, want);
    });

    test('Passive Perception', () => {
      const passive = t.document.getElementById('passivePerceptionValue').textContent;
      assert.equal(passive, String(expected(pc, 'passive', pc.sheet.passive)));
    });

    test('Armor Class', () => {
      assert.equal(t.field('Armor').value, String(expected(pc, 'ac', pc.sheet.ac)));
    });

    test('Iniciativa', () => {
      assert.equal(t.field('Initiative').value, String(expected(pc, 'initiative', pc.sheet.initiative)));
    });
  });
}
