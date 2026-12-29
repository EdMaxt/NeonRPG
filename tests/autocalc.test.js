// Cálculos automáticos de la hoja (AutoCalc.recalc)
'use strict';

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');

describe('AutoCalc', () => {
  let t;
  beforeEach(async () => { t = await loadApp(); });
  afterEach(() => t.close());

  test('bonificador de competencia por nivel', () => {
    const pb = (lvl) => t.app(`AutoCalc.proficiency(${lvl})`);
    assert.deepEqual([1, 4, 5, 8, 9, 12, 13, 16, 17, 20].map(pb), [2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
  });

  test('modificador de característica', () => {
    const mod = (s) => t.app(`AutoCalc.mod(${s})`);
    assert.deepEqual([1, 8, 9, 10, 11, 15, 18, 20].map(mod), [-5, -1, -1, 0, 0, 2, 4, 5]);
  });

  test('HP a nivel 1 = dado de golpe máximo + CON', () => {
    t.set('Class', 'Soldier'); // d10
    t.set('Level', '1');
    t.set('Score CON', '14');
    t.recalc();
    assert.equal(t.field('HP Max').value, '12');
    assert.equal(t.field('HD Max').value, '1d10');
  });

  test('HP en niveles superiores = máximo + (mitad del dado + 1) por nivel + CON por nivel', () => {
    t.set('Class', 'Soldier'); // d10 → 10 + 4×6 + 2×5 (valor fijo de D&D 2024)
    t.set('Level', '5');
    t.set('Score CON', '14');
    t.recalc();
    assert.equal(t.field('HP Max').value, String(10 + 4 * 6 + 2 * 5));
    assert.equal(t.field('HD Max').value, '5d10');
  });

  test('AC según el tipo de armadura (DEX 18) y +2 del escudo', () => {
    t.set('Score DEX', '18');
    const ac = (type, shield = false) => {
      t.field('Armor Type').value = type;
      t.field('Shield').checked = shield;
      t.recalc();
      return t.field('Armor').value;
    };
    assert.equal(ac('Unarmored'), '14');
    assert.equal(ac('Light Armor'), '15');
    assert.equal(ac('Medium Armor Vest'), '15'); // 13 + DEX (máx. +2)
    assert.equal(ac('Medium Armor Suit'), '16'); // 14 + DEX (máx. +2)
    assert.equal(ac('Heavy Armor'), '16'); // sin DEX
    assert.equal(ac('Heavy Armor', true), '18');
  });

  test('salvaciones suman el PB solo si son competentes', () => {
    t.set('Level', '5'); // PB +3
    t.set('Score STR', '16');
    t.recalc();
    assert.equal(t.field('Save STR').value, '+3');
    t.field('Ability Save STR').checked = true;
    t.recalc();
    assert.equal(t.field('Save STR').value, '+6');
  });

  test('conjuros: ataque con signo y CD sin signo', () => {
    t.set('Level', '5'); // PB +3
    t.set('Score INT', '18');
    t.set('Spellcasting Ability', 'INT');
    t.recalc();
    assert.equal(t.field('Spell Attack Bonus').value, '+7');
    assert.equal(t.field('Spell Save DC').value, '15');
    assert.equal(t.field('Spellcasting Modifier').value, '+4');
  });

  test('Passive Perception = 10 + WIS (+PB si es competente, +2×PB con Expertise)', () => {
    t.set('Level', '5'); // PB +3
    t.set('Score WIS', '14');
    const passive = () => { t.recalc(); return t.document.getElementById('passivePerceptionValue').textContent; };
    assert.equal(passive(), '12');
    t.checkbox('Skill Proficiency', 'Perception').checked = true;
    assert.equal(passive(), '15');
    t.checkbox('Skill Expertise', 'Perception').checked = true;
    assert.equal(passive(), '18');
  });
});
