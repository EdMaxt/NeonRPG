// Coherencia de los datos v0.2 y de las versiones que sirve GitHub Pages
'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { CDN_PDF_LIB_VERSION, ROOT } = require('./helpers/load-app');

const json = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const data = json('game_data.json');
const core = json('neon_odyssey_core_traits.json');

describe('Datos del juego', () => {
  test('son de la v0.2.0', () => {
    assert.match(data._meta.source, /v0\.2\.0/);
  });

  test('13 clases, todas con dado de golpe y Core Traits', () => {
    assert.equal(data.classes.length, 13);
    const coreNames = JSON.stringify(core);
    for (const c of data.classes) {
      assert.match(c.hit_die, /^D(6|8|10|12)$/, `${c.name}: hit_die "${c.hit_die}"`);
      assert.ok(coreNames.includes(c.name), `${c.name} no está en neon_odyssey_core_traits.json`);
    }
  });

  test('24 backgrounds con skills, feat y equipo; sus valores fijos existen en los datos', () => {
    assert.equal(data.backgrounds.length, 24);
    const feats = new Set(data.origin_feats.map((f) => f.name));
    for (const bg of data.backgrounds) {
      assert.ok(bg.skill_options.length > 0, `${bg.name}: sin skills`);
      assert.ok(bg.feat_options.length > 0, `${bg.name}: sin feat`);
      assert.ok(bg.equipment_a && bg.equipment_b, `${bg.name}: sin equipo A/B`);
      bg.feat_options.forEach((f) => assert.ok(feats.has(f), `${bg.name}: feat desconocido "${f}"`));
    }
  });

  test('43 Origin feats y armaduras con base y tope de DEX', () => {
    assert.equal(data.origin_feats.length, 43);
    const byName = Object.fromEntries(data.armor_types.map((a) => [a.name, a]));
    assert.equal(byName['Medium Armor Vest'].base, 13);
    assert.equal(byName['Medium Armor Suit'].base, 14);
    assert.equal(byName['Heavy Armor'].dex, false);
  });
});

describe('Versiones', () => {
  test('pdf-lib de los tests = la que index.html carga del CDN', () => {
    const installed = require('pdf-lib/package.json').version;
    assert.equal(installed, CDN_PDF_LIB_VERSION);
  });

  test('index.html pide app.js y style.css con ?v= (contra la caché de Pages)', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.match(html, /static\/app\.js\?v=\d+/);
    assert.match(html, /static\/style\.css\?v=\d+/);
  });
});
