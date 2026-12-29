// Personajes pregenerados oficiales del VIP Playtest (Neon Odyssey v0.1), nivel 3.
// Fuente: Neon_Odyssey_reference/neon-odyssey-early-access-vip-playtest_.../
//   NO_KS_Announcement_CharacterSheets_PreGen_<Nombre>.pdf
//
// `sheet` copia lo que pone la hoja oficial. Orden de skills = orden de la hoja
// (Acrobatics … Technology). `exceptions` recoge cada valor en que la app difiere
// a propósito, con el valor que debe dar la app y el motivo:
//   - rasgos de clase/especie/feat que la app no aplica (CA sin armadura, iniciativa…);
//   - erratas de la propia hoja (un valor que no cuadra con sus propias marcas).
// Todo lo que no está en `exceptions` debe coincidir exactamente con la hoja.
'use strict';

const SKILLS = [
  'Acrobatics', 'Animal Handling', 'Arcana', 'Athletics', 'Computers', 'Deception',
  'History', 'Insight', 'Intimidation', 'Investigation', 'Medicine', 'Nature',
  'Perception', 'Performance', 'Persuasion', 'Religion', 'Sleight of Hand', 'Stealth',
  'Survival', 'Technology',
];

const skills = (values) => Object.fromEntries(SKILLS.map((s, i) => [s, values[i]]));

const WING_IT = 'Wing It (Icon nv. 2) suma la mitad del PB a skills sin competencia; la app no lo aplica';

module.exports = [
  {
    name: 'Ko Tetsutora',
    className: 'Enforcer', // Raizo Enforcer [Renegade], d10
    level: 3,
    armorType: 'Unarmored',
    scores: { STR: 16, DEX: 13, CON: 12, INT: 8, WIS: 10, CHA: 16 },
    saveProf: ['WIS', 'CHA'],
    skillProf: ['Athletics', 'Intimidation', 'Investigation', 'Survival', 'Technology'],
    skillExp: [],
    sheet: {
      pb: 2, hp: 25, ac: 14, initiative: '+3', passive: 10,
      saves: { STR: '+3', DEX: '+1', CON: '+1', INT: '-1', WIS: '+2', CHA: '+5' },
      skills: skills(['+1', '+0', '-1', '+5', '-1', '+3', '-1', '+2', '+5', '+1', '+0', '-1', '+0', '+3', '+3', '-1', '+1', '+1', '+2', '+1']),
    },
    exceptions: {
      ac: { app: 11, reason: 'Intimidating Defense (Renegade): 10 + DEX + CHA sin armadura; la app usa 10 + DEX' },
      initiative: { app: '+1', reason: 'la hoja da +3; ni DEX ni Urban Guide (+WIS, mín. +1) lo explican del todo, y la app solo suma DEX' },
      'skill:Insight': { app: '+0', reason: 'errata de la hoja: +2 sin competencia marcada (WIS 10)' },
    },
  },
  {
    name: 'Ophelia Kalos',
    className: 'Scoundrel', // Gorgonite Scoundrel [Operative], d8
    level: 3,
    armorType: 'Light Armor',
    scores: { STR: 8, DEX: 16, CON: 12, INT: 13, WIS: 10, CHA: 16 },
    saveProf: ['DEX', 'INT'],
    skillProf: ['Acrobatics', 'Computers', 'Deception', 'Insight', 'Perception', 'Persuasion'],
    skillExp: ['Sleight of Hand', 'Stealth'],
    sheet: {
      pb: 2, hp: 21, ac: 15, initiative: '+5', passive: 12,
      saves: { STR: '-1', DEX: '+5', CON: '+1', INT: '+3', WIS: '+0', CHA: '+3' },
      skills: skills(['+5', '+3', '+1', '-1', '+3', '+5', '+1', '+2', '+3', '+1', '+0', '+1', '+2', '+3', '+5', '+1', '+7', '+7', '+0', '+1']),
    },
    exceptions: {
      ac: { app: 14, reason: 'Light Armor en v0.2 es 11 + DEX; la hoja v0.1 da 15' },
      initiative: { app: '+3', reason: 'Readiness (Operative) suma el PB a la iniciativa; la app solo suma DEX' },
      'skill:Animal Handling': { app: '+0', reason: 'errata de la hoja: +3 sin competencia (WIS 10)' },
    },
  },
  {
    name: 'Pixel Pop',
    className: 'Icon', // Glowblin Icon [Holostar], d8
    level: 3,
    armorType: 'Light Armor',
    scores: { STR: 8, DEX: 16, CON: 12, INT: 10, WIS: 13, CHA: 16 },
    saveProf: ['DEX', 'CHA'],
    skillProf: ['Acrobatics', 'Deception', 'Insight', 'Sleight of Hand', 'Technology'],
    skillExp: ['Performance', 'Persuasion'],
    sheet: {
      pb: 2, hp: 21, ac: 14, initiative: '+3', passive: 12,
      saves: { STR: '-1', DEX: '+5', CON: '+1', INT: '+0', WIS: '+1', CHA: '+5' },
      skills: skills(['+5', '+2', '+1', '+0', '+1', '+3', '+1', '+3', '+4', '+1', '+1', '+1', '+2', '+7', '+7', '+1', '+5', '+4', '+2', '+2']),
    },
    exceptions: {
      passive: { app: 11, reason: WING_IT },
      'skill:Animal Handling': { app: '+1', reason: WING_IT },
      'skill:Arcana': { app: '+0', reason: WING_IT },
      'skill:Athletics': { app: '-1', reason: WING_IT },
      'skill:Computers': { app: '+0', reason: WING_IT },
      'skill:Deception': { app: '+5', reason: 'errata de la hoja: competente (Passionate Presence) pero pone +3' },
      'skill:History': { app: '+0', reason: WING_IT },
      'skill:Intimidation': { app: '+3', reason: WING_IT },
      'skill:Investigation': { app: '+0', reason: WING_IT },
      'skill:Nature': { app: '+0', reason: WING_IT },
      'skill:Perception': { app: '+1', reason: WING_IT },
      'skill:Religion': { app: '+0', reason: WING_IT },
      'skill:Stealth': { app: '+3', reason: WING_IT },
      'skill:Survival': { app: '+1', reason: WING_IT },
      // Medicine +1 en la hoja coincide con la app, pero con Wing It debería ser +2 (errata).
    },
  },
  {
    name: 'Pyke Starfall',
    className: 'Disciple', // Solari Disciple [Godhand], d8
    level: 3,
    armorType: 'Unarmored',
    scores: { STR: 8, DEX: 16, CON: 13, INT: 10, WIS: 16, CHA: 12 },
    saveProf: ['STR', 'DEX'],
    skillProf: ['Acrobatics', 'Insight', 'Religion', 'Stealth', 'Technology'],
    skillExp: [],
    sheet: {
      pb: 2, hp: 21, ac: 16, initiative: '+3', passive: 13,
      saves: { STR: '+1', DEX: '+5', CON: '+1', INT: '+0', WIS: '+3', CHA: '+1' },
      skills: skills(['+5', '+3', '+0', '-1', '+0', '+1', '+0', '+5', '+1', '+0', '+3', '+0', '+3', '+1', '+1', '+2', '+3', '+5', '+3', '+2']),
    },
    exceptions: {
      ac: { app: 13, reason: 'Balanced Guard (Disciple): 10 + DEX + WIS sin armadura; la app usa 10 + DEX' },
    },
  },
  {
    name: 'Rett Indigo',
    className: 'Machinist', // Aetheron Machinist [Gravgunner], d8
    level: 3,
    armorType: 'Heavy Armor',
    scores: { STR: 12, DEX: 10, CON: 16, INT: 16, WIS: 13, CHA: 8 },
    saveProf: ['CON', 'INT'],
    skillProf: ['Athletics', 'Investigation', 'Medicine', 'Persuasion', 'Technology'],
    skillExp: [],
    sheet: {
      pb: 2, hp: 27, ac: 16, initiative: '+2', passive: 13,
      saves: { STR: '+1', DEX: '+0', CON: '+5', INT: '+5', WIS: '+1', CHA: '-1' },
      skills: skills(['+0', '+1', '+3', '+3', '+3', '-1', '+3', '+1', '-1', '+5', '+3', '+3', '+3', '-1', '+1', '+3', '+0', '+0', '+1', '+5']),
    },
    exceptions: {
      initiative: { app: '+0', reason: 'Overwatch (origin feat) suma el PB a la iniciativa; la app solo suma DEX' },
      'skill:Perception': { app: '+1', reason: 'errata de la hoja: +3 sin competencia marcada (WIS 13)' },
      passive: { app: 11, reason: 'misma errata de Perception (la hoja pone 13)' },
    },
  },
  {
    name: 'Ziggy Woog',
    className: 'Gridrunner', // Saurian Gridrunner [Hypercoder], d6
    level: 3,
    armorType: 'Light Armor',
    scores: { STR: 8, DEX: 12, CON: 16, INT: 16, WIS: 13, CHA: 10 },
    saveProf: ['INT', 'WIS'],
    skillProf: ['Computers', 'History', 'Investigation', 'Perception', 'Technology'],
    skillExp: ['Arcana'],
    sheet: {
      pb: 2, hp: 26, ac: 12, initiative: '+1', passive: 10,
      saves: { STR: '-1', DEX: '+1', CON: '+3', INT: '+5', WIS: '+1', CHA: '+0' },
      skills: skills(['+1', '+1', '+7', '-1', '+5', '+0', '+5', '+1', '+0', '+5', '+3', '+3', '+1', '+0', '+0', '+3', '+1', '+1', '+1', '+5']),
    },
    exceptions: {
      hp: { app: 23, reason: 'la hoja da 3 HP más (6 + 2×4 + 3×3 = 23); no se ve qué rasgo los da' },
      'save:WIS': { app: '+3', reason: 'errata de la hoja: salvación de WIS competente pero pone +1' },
      'skill:Medicine': { app: '+1', reason: 'errata de la hoja: +3 sin competencia (parece cambiada con Perception)' },
      'skill:Perception': { app: '+3', reason: 'errata de la hoja: competente pero pone +1' },
      passive: { app: 13, reason: 'misma errata de Perception (la hoja pone 10)' },
    },
  },
];

module.exports.SKILLS = SKILLS;
