/**
 * Neon Odyssey — Character Sheet Generator
 * Frontend-only version for GitHub Pages
 *
 * Estructura:
 * - game_data.json  → datos del juego (cargados vía fetch)
 * - index.html      → formulario (generado dinámicamente)
 * - app.js          → lógica de UI, auto-calc, export/import, PDF
 * - styles.css      → estilos (4 temas)
 * - template.pdf    → plantilla PDF (para rellenar con pdf-lib)
 */

// ============================================================
// CONFIGURACIÓN
// ============================================================

const CONFIG = {
  // Ruta a los datos del juego (puede ajustarse para subdominios)
  gameDataPath: 'game_data.json',
  // Cambiar al actualizar los JSON o la plantilla, para saltar la caché del navegador
  dataVersion: '0.2.0-bg',
  // Plantilla PDF (incluida en el repositorio)
  templatePdf: 'template.pdf',
  // Número de slots para las secciones dinámicas
  maxAttacks: 10,
  maxFactions: 12,
  maxMagicItems: 6,
  maxSpells: 32,
  // Nombre por defecto para exportación
  defaultCharName: 'Character',
  // Prefijo para archivos exportados
  exportPrefix: 'Neon_Odyssey',
  // Id del contenedor principal
  containerId: 'sheetContainer',
};

// ============================================================
// ESTADO DE LA APLICACIÓN
// ============================================================

const appState = {
  gameData: null,
  loaded: false,
  theme: localStorage.getItem('neonOdysseyTheme') || 'theme-neon',
  autoCalc: localStorage.getItem('neonOdysseyAutoCalc') !== '0',
  draftKey: 'neonOdysseyDraft',
};

const AutoCalc = {
  proficiency(level) {
    const bonuses = [0,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,6,6,6,6,8];
    return bonuses[level] || 0;
  },
  mod(value) {
    return Math.floor((value - 10) / 2);
  },
  recalc() {
    const form = document.getElementById('sheetForm');
    if (!form) return;
    const level = parseInt(form.querySelector('[name="Level"]')?.value || 1, 10);
    const pb = AutoCalc.proficiency(level);

    const getVal = (name) => {
      const el = form.querySelector(`[name="${name}"]`);
      return el ? parseInt(el.value, 10) || 0 : 0;
    };

    const setVal = (name, val) => {
      const el = form.querySelector(`[name="${name}"]`);
      if (el) {
        // No añadir el prefijo '+' a los campos type="number"
        const displayVal = el.type === 'number' ? val : (val < 0 ? val : '+' + val);
        el.value = displayVal;
      }
    };

    const abilities = ['STR','DEX','CON','INT','WIS','CHA'];
    abilities.forEach(ab => {
      const modInput = form.querySelector(`[name="Mod ${ab}"]`);
      if (modInput) {
        const scoreVal = getVal(`Score ${ab}`);
        modInput.value = AutoCalc.mod(scoreVal);
      }
      const saveInput = form.querySelector(`[name="Save ${ab}"]`);
      if (saveInput) {
        const modInput = form.querySelector(`[name="Mod ${ab}"]`);
        let mod = 0;
        if (modInput) mod = parseInt(modInput.value, 10) || 0;
        let total = mod;
        const profCheckbox = form.querySelector(`[name="Ability Save ${ab}"]`);
        if (profCheckbox && profCheckbox.checked) {
          total += pb;
        }
        total = (total < 0 ? total : '+' + total);
        saveInput.value = total;
      }
    });

    const acInput = form.querySelector('[name="Armor"]');
    if (acInput) {
      const dexMod = AutoCalc.mod(getVal('Score DEX'));
      const armorType = form.querySelector('[name="Armor Type"]')?.value || 'Unarmored';
      // Base y tope de DEX según la tabla de armaduras (game_data.armor_types)
      const armor = (appState.gameData?.armor_types || []).find(a => a.name === armorType)
        || { base: 10, dex: true, dex_cap: null };
      let ac = armor.base;
      if (armor.dex) ac += armor.dex_cap == null ? dexMod : Math.min(dexMod, armor.dex_cap);

      const shield = form.querySelector('[name="Shield"]');
      if (shield && shield.checked) ac += appState.gameData?.shield_bonus ?? 2;
      acInput.value = ac;
    }

    const initInput = form.querySelector('[name="Initiative"]');
    if (initInput) {
      const dexMod = AutoCalc.mod(getVal('Score DEX'));
      initInput.value = (dexMod < 0 ? dexMod : '+' + dexMod);
    }

    const hpInput = form.querySelector('[name="HP Max"]');
    if (hpInput && appState.autoCalc) {
      const level = parseInt(form.querySelector('[name="Level"]')?.value || 1, 10);
      const conMod = AutoCalc.mod(getVal('Score CON'));
      const className = form.querySelector('[name="Class"]')?.value || '';
      const hitDie = getClassHitDie(className) || 8;
      // Nivel 1: dado máximo + CON. Niveles 2+: valor fijo de D&D 2024 (mitad del dado + 1) + CON
      const hp = hitDie + (level - 1) * (hitDie / 2 + 1) + conMod * level;
      hpInput.value = hp > 0 ? hp : 1;
    }

    const spellcastingAbility = form.querySelector('[name="Spellcasting Ability"]')?.value || 'CHA';
    const spellModValue = AutoCalc.mod(getVal('Score ' + spellcastingAbility));

    const spellAtk = form.querySelector('[name="Spell Attack Bonus"]');
    if (spellAtk) {
      spellAtk.value = (spellModValue + pb < 0 ? (spellModValue + pb) : '+' + (spellModValue + pb));
    }

    const spellDC = form.querySelector('[name="Spell Save DC"]');
    if (spellDC) {
      spellDC.value = 8 + pb + spellModValue; // una CD es un número absoluto, sin signo
    }

    const spellMod = form.querySelector('[name="Spellcasting Modifier"]');
    if (spellMod) {
      spellMod.value = (spellModValue < 0 ? spellModValue : '+' + spellModValue);
    }

    // Actualizar profBonusValue
    const pbEl = document.getElementById('profBonusValue');
    if (pbEl) pbEl.textContent = '+' + pb;

    // Passive Perception = 10 + modificador de Perception (WIS + PB si es competente, 2×PB con Expertise)
    const passivePerceptionEl = document.getElementById('passivePerceptionValue');
    if (passivePerceptionEl) {
      const isExp = !!form.querySelector('input[name="Skill Expertise"][value="Perception"]:checked');
      const isProf = isExp || !!form.querySelector('input[name="Skill Proficiency"][value="Perception"]:checked');
      const perception = AutoCalc.mod(getVal('Score WIS')) + (isExp ? 2 * pb : isProf ? pb : 0);
      passivePerceptionEl.textContent = 10 + perception;
    }

    // Actualizar HD Max
    updateHDMax(appState.gameData, document.getElementById('classSelect')?.value || '');
  }
};

// ============================================================
// UTILIDADES
// ============================================================

/**
 * Genera un identificador único
 * @returns {string} Identificador
 */
function generateId() {
  return 'id_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

/**
 * Sanitiza un string para uso seguro en HTML
 * @param {string} str - Cadena a sanitizar
 * @returns {string} Cadena segura
 */
function sanitizeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/**
 * Escapa un valor para atributos HTML
 * @param {string} value - Valor a escapar
 * @returns {string} Valor escapado
 */
function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Genera un ID único para un campo del formulario
 * @param {string} base - Prefijo base
 * @returns {string} ID único
 */
function fieldId(base) {
  return `${base}_${generateId()}`;
}

/**
 * Muestra un mensaje de error en el área de notificaciones.
 * @param {string} message - El mensaje de error a mostrar.
 */
function showError(message) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.style.cssText = `
      position:fixed;bottom:20px;left:50%;transform:translateX(-50%);
      background:#ff4444;color:#fff;padding:10px 20px;border-radius:6px;
      font-size:0.9rem;z-index:9999;box-shadow:0 2px 8px rgba(0,0,0,0.3);
    `;
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.style.opacity = '1';
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

/**
 * Busca un bloque de campo por su etiqueta de texto.
 * @param {string} labelText - Etiqueta de texto a buscar.
 * @returns {HTMLElement|null} El bloque de campo encontrado o null.
 */
function getFieldBlockByLabel(labelText) {
  const fieldBlocks = document.querySelectorAll('.field-block');
  for (const block of fieldBlocks) {
    const label = block.querySelector('.field-label');
    if (label && label.textContent.trim() === labelText) {
      return block;
    }
  }
  return null;
}

/**
 * Obtiene el tamaño de dado (hit die) de una clase
 * @param {string} className - Nombre de la clase
 * @returns {string|null} Ejemplo: 'D8', 'D10', 'D12'
 */
function getClassHitDie(className) {
  const data = appState.gameData;
  if (!data) return null;
  const cls = (data.classes || []).find(c => c.name === className);
  if (!cls) return null;
  // Extract number from hit_die (e.g., "D6" → 6)
  const hitDieStr = cls.hit_die;
  const match = hitDieStr.match(/\d+/);
  return match ? parseInt(match[0], 10) : null;
}

/**
 * Actualiza el campo HD Max basado en el nivel y la clase seleccionada
 */
function updateHDMax(data, className) {
  const hdMaxEl = document.getElementById('hdMax');
  if (!hdMaxEl) return;

  const levelEl = document.querySelector('[name="Level"]');
  if (!levelEl) return;

  const level = parseInt(levelEl.value, 10) || 1;
  const hitDie = getClassHitDie(className);

  if (hitDie) {
    hdMaxEl.value = level + 'd' + hitDie;
    hdMaxEl.readOnly = appState.autoCalc;
  } else {
    hdMaxEl.value = '';
    hdMaxEl.readOnly = false;
  }
}

// ============================================================
// POBLADO DE SKILLS
// ============================================================


// ============================================================
// CARGA DE DATOS
// ============================================================

/**
 * Carga los datos del juego desde game_data.json y neon_odyssey_core_traits.json
 */
async function loadGameData() {
  try {
    appState.gameData = await fetch(`${CONFIG.gameDataPath}?v=${CONFIG.dataVersion}`)
      .then(response => {
        if (!response.ok) {
          throw new Error(`Error HTTP: ${response.status}`);
        }
        return response.json();
      })
      .catch(error => {
        console.error('Error cargando game_data.json:', error);
        showError('No se pudieron cargar los datos del juego. Verifica que game_data.json esté en la misma carpeta.');
        return null;
      });

    // Cargar Core Traits (opcional, no bloquea si falla)
    try {
      appState.coreTraits = await fetch(`neon_odyssey_core_traits.json?v=${CONFIG.dataVersion}`)
        .then(response => {
          if (!response.ok) return null;
          return response.json();
        });
    } catch (error) {
      console.warn('Core Traits no disponibles, continuando sin ellos...');
      appState.coreTraits = null;
    }

    if (appState.gameData) {
      appState.loaded = true;
      initializeForm();
      setupEventListeners();
      loadDraft();
      renderBackgroundInfo();
      // Recalc AFTER loading draft to ensure auto-calculated values override loaded ones
      if (appState.autoCalc) {
        AutoCalc.recalc();
      }
      calculateInitialStats();
      console.log('Game data loaded:', appState.gameData);
      if (appState.coreTraits) {
        console.log('Core Traits loaded');
      }
    }
  } catch (error) {
    console.error('Error cargando datos:', error);
    showError('Error inesperado al cargar los datos del juego.');
  }
}

/**
 * Inicializa el formulario una vez que los datos están cargados
 */
function initializeForm() {
  const data = appState.gameData;

  // Llena las opciones dinámicas (Class, Species, Homeworld, Armor Type)
  populateSelects(data);
  populateFeats(data);
  populateWeaponProficiencies(data);
  populateToolProficiencies(data);
  populateLanguageGroups(data);
  populateLifestyle(data);

  // Genera los slots dinámicos (ataques, facciones, objetos mágicos, hechizos)
  generateAttackSlots();
  generateFactionSlots(data);
  generateMagicItemSlots(data);
  generateSpellSlots(data);

  // Poblar la sección de skills (competencias de la clase)
  populateSkills(data);

  // Configura el submenú de subcases
  setupSubclassDropdown(data);

  // Filtro de feats por homeworld
  setupFeatsFilter();

  // Establece el tema inicial
  setTheme(appState.theme);
}

/**
 * Carga el borrador guardado
 */
function loadDraft() {
  const saved = localStorage.getItem(appState.draftKey);
  if (!saved) return;

  try {
    const data = JSON.parse(saved);
    if (typeof data !== 'object' || data === null) return;

    const form = document.getElementById('sheetForm');
    if (!form) return;

    // Resetea todos los checkboxes y multi-selects
    form.querySelectorAll('input[type="checkbox"]').forEach(cb => { cb.checked = false; });
    form.querySelectorAll('select[multiple]').forEach(sel => {
      Array.from(sel.options).forEach(o => { o.selected = false; });
    });

    // Restaura los valores
    for (const [key, value] of Object.entries(data)) {
      const elements = form.querySelectorAll(`[name="${escapeAttr(key)}"]`);
      if (!elements.length) continue;
      const values = Array.isArray(value) ? value : [value];
      elements.forEach(el => {
        if (el.type === 'checkbox') {
          el.checked = values.includes(el.value);
        } else if (el.tagName === 'SELECT' && el.multiple) {
          Array.from(el.options).forEach(opt => {
            opt.selected = values.includes(opt.value);
          });
        } else {
          el.value = values[0];
        }
      });
    }

    restoreBackgroundApplied(data[BACKGROUND_APPLIED_KEY]);
    restoreClassApplied(data[CLASS_APPLIED_KEY]);
    // Las opciones de equipo dependen de la clase: se crean ahora y se restaura la elegida
    populateClassEquipmentOptions(data['Class Equipment'] || '');
    populateBackgroundToolOptions(data['Background Tool'] || '');

    // Actualiza paneles dinámicos
    if (typeof updateSubclasses === 'function') updateSubclasses();
    if (typeof filterFeats === 'function') filterFeats();

  } catch (e) {
    console.error('Error cargando borrador:', e);
  }
}

/**
 * Guarda el borrador en localStorage
 */
function saveDraft() {
  const form = document.getElementById('sheetForm');
  if (!form) return;

  const data = {};
  // Checkboxes agrupados por nombre
  form.querySelectorAll('input[type="checkbox"]').forEach(cb => {
    if (!cb.checked || !cb.name) return;
    if (!data[cb.name]) data[cb.name] = [];
    data[cb.name].push(cb.value);
  });
  // Campos de valor único (EXCEPT HP Max, which is auto-calculated)
  form.querySelectorAll('input:not([type="checkbox"]), select:not([multiple]), textarea').forEach(el => {
    if (el.name && el.name !== 'HP Max') data[el.name] = el.value;
  });
  // Multi-selects
  form.querySelectorAll('select[multiple]').forEach(el => {
    if (el.name) data[el.name] = Array.from(el.selectedOptions).map(o => o.value).filter(Boolean);
  });

  // Lo que marcó el background, para poder deshacerlo tras recargar la página
  data[BACKGROUND_APPLIED_KEY] = backgroundApplied;
  data[CLASS_APPLIED_KEY] = classApplied;

  localStorage.setItem(appState.draftKey, JSON.stringify(data));
}

/**
 * Configura los listeners del formulario
 */
function setupEventListeners() {
  const form = document.getElementById('sheetForm');
  if (!form) return;

  // Auto-calc toggle
  const autoCalcToggle = document.getElementById('autocalcToggle');
  if (autoCalcToggle) {
    autoCalcToggle.checked = appState.autoCalc;
    autoCalcToggle.addEventListener('change', () => {
      appState.autoCalc = autoCalcToggle.checked;
      localStorage.setItem('neonOdysseyAutoCalc', appState.autoCalc ? '1' : '0');
      AutoCalc.recalc();
    });
  }

  // Recalcula cuando hay cambios relevantes
  const recalculateCallback = () => AutoCalc.recalc();
  form.addEventListener('input', debounce(recalculateCallback, 150));

  // Cambio de clase
  const classSelect = document.getElementById('classSelect');
  if (classSelect) {
    classSelect.addEventListener('change', () => {
      const selectedClass = classSelect.value;
      applyClassProficiencies();
      if (selectedClass) applyCoreTraits(selectedClass);
      populateClassEquipmentOptions(document.getElementById('classEquipment')?.value || '');
      applyClassEquipment();
      AutoCalc.recalc();
      window.filterFeats();
    });
    // Aplicar competencias iniciales
    applyClassProficiencies();
  }

  // Cambio de tipo de armadura
  const armorSel = document.getElementById('armorTypeSelect');
  if (armorSel) armorSel.addEventListener('change', AutoCalc.recalc);

  // Cambio de escudo
  const shieldCb = document.getElementById('shieldCheck');
  if (shieldCb) shieldCb.addEventListener('change', AutoCalc.recalc);

  // Cambio de homeworld
  const homeworldSelect = document.getElementById('homeworldSelect');
  if (homeworldSelect) {
    homeworldSelect.addEventListener('change', window.filterFeats);
    window.filterFeats();
  }

  const backgroundSelect = document.getElementById('backgroundSelect');
  if (backgroundSelect) {
    backgroundSelect.addEventListener('change', () => applyBackground(backgroundSelect.value));
  }
  const classEquipment = document.getElementById('classEquipment');
  if (classEquipment) classEquipment.addEventListener('change', applyClassEquipment);
  const backgroundEquipment = document.getElementById('backgroundEquipment');
  if (backgroundEquipment) {
    backgroundEquipment.addEventListener('change', () => applyBackground(backgroundSelect?.value || ''));
  }
  const backgroundTool = document.getElementById('backgroundTool');
  if (backgroundTool) {
    backgroundTool.addEventListener('change', () => applyBackground(backgroundSelect?.value || ''));
  }

  // Cambio de subcase
  const subclassSelect = document.getElementById('subclassSelect');
  if (subclassSelect) {
    subclassSelect.addEventListener('change', AutoCalc.recalc);
  }

  // Validación en tiempo real
  form.addEventListener('input', validateFields);
  form.addEventListener('blur', validateFields, true);

  // Auto-guardar borrador
  form.addEventListener('input', debounce(saveDraft, 300));

  // Botón Add Spell
  const addSpellBtn = document.getElementById('addSpellBtn');
  if (addSpellBtn) {
    addSpellBtn.addEventListener('click', addSpellSlot);
  }

  // Redirección de navegación suave
  document.querySelectorAll('.sticky-nav a').forEach(link => {
    link.addEventListener('click', function(e) {
      e.preventDefault();
      const targetId = this.getAttribute('href');
      const target = document.querySelector(targetId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (!target.hasAttribute('open')) {
          target.setAttribute('open', '');
        }
      }
    });
  });
}

// Botones de generación de PDF y limpieza de borrador
document.addEventListener('DOMContentLoaded', () => {
  const generatePdfBtn = document.getElementById('generatePDF');
  if (generatePdfBtn) {
    generatePdfBtn.addEventListener('click', generatePDF);
  }
  setupPdfPreview();

  const clearDraft = document.getElementById('clearDraft');
  if (clearDraft) {
    clearDraft.addEventListener('click', () => {
      localStorage.removeItem('neonOdysseyDraft');
      showToast('Borrador eliminado.');
      // En teoría deberíamos also resetear el formulario aquí
    });
  }

  // Exportar/Importar JSON
  const exportBtn = document.getElementById('exportBtn');
  if (exportBtn) {
    exportBtn.addEventListener('click', exportCharacter);
  }

  const importBtn = document.getElementById('importBtn');
  if (importBtn) {
    importBtn.addEventListener('click', () => {
      const importFile = document.getElementById('importFile');
      if (importFile) importFile.click();
    });
  }

  const importFile = document.getElementById('importFile');
  if (importFile) {
    importFile.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        importCharacter(e.target.files[0]);
      }
    });
  }
});

// ============================================================
// TEMA Y ESTILOS
// ============================================================

/**
 * Cambia el tema de la aplicación
 * @param {string} themeName - Nombre del tema
 */
function setTheme(themeName) {
  document.body.className = themeName;
  localStorage.setItem('neonOdysseyTheme', themeName);
}

// ============================================================
// POBLADO DE SELECTS Y CHECKBOXES
// ============================================================

/**
 * Llena los selects de clase, especie, planeta e tipo de armadura
 * @param {object} data - Datos del juego
 */
function populateSelects(data) {
  const classSelect = document.getElementById('classSelect');
  const subclassSelect = document.getElementById('subclassSelect');
  const speciesSelect = document.getElementById('speciesSelect');
  const homeworldSelect = document.getElementById('homeworldSelect');
  const armorTypeSelect = document.getElementById('armorTypeSelect');

  if (classSelect) {
    classSelect.innerHTML = '<option value="">— Seleccionar —</option>';
    (data.classes || []).forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.name;
      opt.textContent = c.name;
      classSelect.appendChild(opt);
    });
  }

  if (subclassSelect) {
    subclassSelect.innerHTML = '<option value="">— Seleccionar clase primero —</option>';
  }

  const backgroundSelect = document.getElementById('backgroundSelect');
  if (backgroundSelect) {
    backgroundSelect.innerHTML = '<option value="">— Seleccionar —</option>';
    (data.backgrounds || []).forEach(b => {
      const opt = document.createElement('option');
      opt.value = b.name;
      opt.textContent = b.name;
      backgroundSelect.appendChild(opt);
    });
  }

  if (speciesSelect) {
    speciesSelect.innerHTML = '<option value="">— Seleccionar —</option>';
    (data.species || []).forEach(s => {
      const opt = document.createElement('option');
      opt.value = s.name;
      opt.textContent = s.name;
      speciesSelect.appendChild(opt);
    });
  }

  if (homeworldSelect) {
    homeworldSelect.innerHTML = '<option value="">— Seleccionar —</option>';
    (data.worlds || []).forEach(w => {
      const opt = document.createElement('option');
      opt.value = w.name;
      const tagText = (w.aspects || []).join(', ');
      opt.textContent = `${w.name} (${tagText})`;
      homeworldSelect.appendChild(opt);
    });
  }

  if (armorTypeSelect) {
    armorTypeSelect.innerHTML = '<option value="">— Seleccionar —</option>';
    (data.armor_types || []).forEach(a => {
      const opt = document.createElement('option');
      opt.value = a.name;
      opt.textContent = a.name;
      armorTypeSelect.appendChild(opt);
    });
  }
}

/**
 * Llena el selector de feats
 * @param {object} data - Datos del juego
 */
function populateFeats(data) {
  const featsContainer = getFieldBlockByLabel('Feats and Professions');
  if (!featsContainer) return;

  const checkboxTable = featsContainer.querySelector('.checkbox-table');
  if (!checkboxTable) return;

  checkboxTable.innerHTML = '';
  (data.origin_feats || []).forEach(feat => {
    const label = document.createElement('label');
    label.className = 'checkbox-label';
    label.title = feat.prerequisite || '';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.name = 'Feats and Professions';
    cb.value = feat.name;
    const span = document.createElement('span');
    span.className = 'cb-text';
    span.textContent = feat.name;
    label.appendChild(cb);
    label.appendChild(span);
    checkboxTable.appendChild(label);
  });
}

/**
 * Llena las opciones de competencia de armas
 * @param {object} data - Datos del juego
 */
function populateWeaponProficiencies(data) {
  const weaponGroups = [
    { title: 'Simple Melee', key: 'simple_melee' },
    { title: 'Simple Ranged', key: 'simple_ranged' },
    { title: 'Martial Melee', key: 'martial_melee' },
    { title: 'Martial Ranged', key: 'martial_ranged' },
  ];

  const container = getFieldBlockByLabel('Weapon Proficiencies');
  if (!container) return;

  const checkboxTable = container.querySelector('.checkbox-table');
  if (!checkboxTable) return;

  checkboxTable.innerHTML = '';

  weaponGroups.forEach(group => {
    const h5 = document.createElement('h5');
    h5.textContent = group.title;
    checkboxTable.appendChild(h5);

    const div = document.createElement('div');
    div.className = 'weapon-group';

    const weapons = (data.weapons && data.weapons[group.key]) || [];
    weapons.forEach(wpn => {
      const label = document.createElement('label');
      label.className = 'checkbox-label';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.name = 'Weapon Proficiencies';
      cb.value = wpn;
      const span = document.createElement('span');
      span.className = 'cb-text';
      span.textContent = wpn;
      label.appendChild(cb);
      label.appendChild(span);
      div.appendChild(label);
    });

    checkboxTable.appendChild(div);
  });
}

/**
 * Llena las opciones de competencia de herramientas
 * @param {object} data - Datos del juego
 */
function populateToolProficiencies(data) {
  const container = getFieldBlockByLabel('Tool Proficiencies');
  if (!container) return;

  const checkboxTable = container.querySelector('.checkbox-table');
  if (!checkboxTable) return;

  const tools = (data.tools || []);
  checkboxTable.innerHTML = '';
  tools.forEach(tool => {
    const label = document.createElement('label');
    label.className = 'checkbox-label';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.name = 'Tool Proficiencies';
    cb.value = tool;
    const span = document.createElement('span');
    span.className = 'cb-text';
    span.textContent = tool;
    label.appendChild(cb);
    label.appendChild(span);
    checkboxTable.appendChild(label);
  });
}

/**
 * Llena las grupos de idiomas
 * @param {object} data - Datos del juego
 */
function populateLanguageGroups(data) {
  const container = getFieldBlockByLabel('Languages');
  if (!container) return;

  const checkboxTable = container.querySelector('.checkbox-table');
  if (!checkboxTable) return;

  checkboxTable.innerHTML = '';

  const languageGroups = data.language_groups || [];
  languageGroups.forEach(group => {
    const h5 = document.createElement('h5');
    h5.textContent = group.name || 'Languages';
    checkboxTable.appendChild(h5);

    const div = document.createElement('div');
    div.className = 'language-group';

    (group.languages || []).forEach(lang => {
      const label = document.createElement('label');
      label.className = 'checkbox-label';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.name = 'Languages';
      cb.value = lang;
      const span = document.createElement('span');
      span.className = 'cb-text';
      span.textContent = lang;
      label.appendChild(cb);
      label.appendChild(span);
      div.appendChild(label);
    });

    checkboxTable.appendChild(div);
  });
}

/**
 * Llena la sección de skills con los opcionales de la clase seleccionada
 * @param {object} data - Datos del juego
 */
function populateSkills(data) {
  const classSelect = document.getElementById('classSelect');
  const skillsContainer = document.querySelector('#section-skills .grid-3');
  if (!skillsContainer || !classSelect) return;

  // Conserva lo marcado al regenerar (p. ej. al cambiar de clase)
  const wasChecked = (name) => new Set(Array.from(
    skillsContainer.querySelectorAll(`input[name="${name}"]:checked`), (cb) => cb.value));
  const prevProf = wasChecked('Skill Proficiency');
  const prevExp = wasChecked('Skill Expertise');

  skillsContainer.innerHTML = '';
  const selectedClass = classSelect.value;
  const classProf = data.class_proficiencies && data.class_proficiencies[selectedClass];
  const allSkills = data.skills || [];
  const skillOptions = classProf && Array.isArray(classProf.skill_options) ? classProf.skill_options : [];
  const skillChoose = classProf ? classProf.skill_choose : 2;

  // Mostrar todos los skills, pero resaltar los disponibles para la clase
  allSkills.forEach(skill => {
    const isAvailable = skillOptions.length === 0 || skillOptions.includes(skill);
    const label = document.createElement('label');
    label.className = `checkbox-label skill-option ${isAvailable ? 'skill-allowed' : ''}`;
    label.title = isAvailable ? `Disponible para ${selectedClass}` : 'No disponible para esta clase';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.name = 'Skill Proficiency';
    cb.value = skill;
    cb.checked = prevProf.has(skill); // Nunca auto-selecciona
    const span = document.createElement('span');
    span.className = 'cb-text';
    span.textContent = skill;
    label.appendChild(cb);
    label.appendChild(span);

    const expLabel = document.createElement('label');
    expLabel.className = 'skill-expertise';
    expLabel.title = `Expertise en ${skill} (doble Proficiency Bonus)`;
    const expCb = document.createElement('input');
    expCb.type = 'checkbox';
    expCb.name = 'Skill Expertise';
    expCb.value = skill;
    expCb.checked = prevExp.has(skill);
    expLabel.appendChild(expCb);
    expLabel.appendChild(document.createTextNode('Exp'));

    const row = document.createElement('div');
    row.className = 'skill-row';
    row.appendChild(label);
    row.appendChild(expLabel);
    skillsContainer.appendChild(row);
  });
}

// ============================================================
// APLICACIÓN DE COMPETENCIAS DE CLASE
// ============================================================

function applyClassProficiencies() {
  const data = appState.gameData;
  if (!data) return;

  const classSelect = document.getElementById('classSelect');
  const subclassSelect = document.getElementById('subclassSelect');
  const skillsContainer = document.querySelector('#section-skills .grid-3');
  const saveCheckboxes = document.querySelectorAll('[name^="Ability Save "]');

  const selectedClass = classSelect ? classSelect.value : '';
  const selectedSubclass = subclassSelect ? subclassSelect.value : '';
  const classProf = data.class_proficiencies && data.class_proficiencies[selectedClass];

  // Actualizar checkboxes de salvación
  saveCheckboxes.forEach(cb => {
    const ab = cb.name.split(' ')[2];
    cb.checked = !!(classProf && Array.isArray(classProf.saves) && classProf.saves.includes(ab));
  });

  // Actualizar skills
  if (skillsContainer) {
    populateSkills(data);
  }

  // Actualizar HD Max
  updateHDMax(data, selectedClass);

  // Si hay subclass, actualizar habilidades de la subclass (si aplica)
  if (selectedSubclass && data.subclasses && data.subclasses[selectedClass]) {
    // Subclass mechanics can augment skills here
  }
}

// ============================================================
// BACKGROUNDS (v0.2)
// ============================================================

/** Lo que marcó automáticamente el último background, para poder deshacerlo al cambiar */
const backgroundApplied = { skills: [], feats: [], tools: [], equipment: [], credits: [] };
/** Clave del borrador donde se guarda backgroundApplied (no es un campo del formulario) */
const BACKGROUND_APPLIED_KEY = '_backgroundApplied';

/** Restaura backgroundApplied desde el borrador; si falta o no es válido, lo deja vacío */
function restoreBackgroundApplied(saved) {
  Object.keys(backgroundApplied).forEach((k) => {
    const list = saved && Array.isArray(saved[k]) ? saved[k] : [];
    backgroundApplied[k] = list.filter((v) => typeof v === 'string');
  });
}

const findBackground = (name) => (appState.gameData?.backgrounds || []).find(b => b.name === name);

/**
 * Muestra feat, skills, herramienta y equipo del background seleccionado
 */
function renderBackgroundInfo() {
  const info = document.getElementById('backgroundInfo');
  const bg = findBackground(document.getElementById('backgroundSelect')?.value);
  if (!info) return;
  if (!bg) {
    info.innerHTML = '';
    info.classList.remove('visible');
    return;
  }
  const skills = bg.skills_fixed ? bg.skill_options.join(', ')
    : `Elige ${bg.skill_choose}: ${bg.skill_options.join(', ')}`;
  const rows = [
    ['Feat', bg.feat],
    ['Skills', skills],
    ['Tool', bg.tool],
    ['Equipo (A)', bg.equipment_a],
    ['Equipo (B)', bg.equipment_b],
  ].filter(([, v]) => v);
  info.innerHTML = `<strong>${sanitizeHtml(bg.name)}</strong>\n` + rows
    .map(([k, v]) => `<span class="hw-detail">${sanitizeHtml(k)}: ${sanitizeHtml(v)}</span>`).join('\n');
  info.classList.add('visible');
}

/**
 * Separa el equipo de un background en objetos y dinero.
 * "Combat Knife, Datapad (anatomy, psychology, or robotics), 2 Belt Packs, $190"
 * → { items: ['Combat Knife', 'Datapad (anatomy, psychology, or robotics)', '2 Belt Packs'], money: 190 }
 * Las comas dentro de paréntesis o de una cifra ("$2,500") no separan. "(same as above)" se refiere a la herramienta
 * que da el background, y se escribe así en la hoja.
 */
function parseBackgroundEquipment(text, toolName = '') {
  const parts = [];
  let depth = 0;
  let current = '';
  const str = String(text);
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    // Una coma entre dígitos es de miles ("$2,500"), no separa objetos
    const thousands = /\d/.test(str[i - 1] || '') && /\d/.test(str[i + 1] || '');
    if (ch === ',' && depth === 0 && !thousands) {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);

  // "Outrunner's Pack and $220" (sin coma antes del dinero) → dos partes
  const split = parts.flatMap((p) => {
    const m = p.match(/^(.*\S)\s+and\s+(\$\s*[\d,]+)\s*$/);
    return m ? [m[1], m[2]] : [p];
  });

  const items = [];
  let money = 0;
  for (const part of split) {
    // "and $600" / "choose Artist's Supplies or …": el conector no forma parte del objeto
    const raw = part.trim().replace(/^(and|choose)\s+/i, '');
    if (!raw) continue;
    const cash = raw.match(/^\$\s*([\d,]+)$/);
    if (cash) money += Number(cash[1].replace(/,/g, ''));
    else if (/\(same as above\)/i.test(raw)) items.push(toolName || raw.replace(/\s*\(same as above\)/i, ' (background tool)'));
    else items.push(raw);
  }
  return { items, money };
}

/** Añade líneas al final de Equipment; devuelve las que añadió */
function appendEquipmentLines(lines) {
  const el = document.querySelector('[name="Equipment"]');
  if (!el || !lines.length) return [];
  const current = el.value.replace(/\s+$/, '');
  el.value = [current, ...lines].filter(Boolean).join('\n');
  return [...lines];
}

/** Quita de Equipment esas líneas (una vez cada una), si siguen tal cual */
function removeEquipmentLines(lines) {
  const el = document.querySelector('[name="Equipment"]');
  if (!el || !lines.length) return;
  const remaining = el.value.split(/\r?\n/);
  for (const line of lines) {
    const i = remaining.findIndex((l) => l.trim() === line);
    if (i !== -1) remaining.splice(i, 1);
  }
  el.value = remaining.join('\n').replace(/^\n+|\n+$/g, '');
}

/**
 * Suma `delta` al número de Credits, conservando lo que lo acompañe ("1500 cr").
 * Devuelve false si Credits tiene texto sin número y no se puede sumar.
 */
function addCredits(delta) {
  const el = document.querySelector('[name="Credits"]');
  if (!el || !delta) return false;
  const value = el.value.trim();
  if (!value) {
    if (delta < 0) return false; // ya lo vaciaron a mano: no se deja en negativo
    el.value = String(delta);
    return true;
  }
  const m = value.match(/-?\d[\d,]*/);
  if (!m) return false;
  const total = Number(m[0].replace(/,/g, '')) + delta;
  el.value = value.replace(m[0], String(total));
  return true;
}

/**
 * Herramientas entre las que elige el background, en el orden del libro.
 * "one kind of Crafter's Tools" se expande a sus herramientas; "(or choose your own)"
 * permite cualquiera. Vacío si la herramienta es fija o no hay herramienta.
 */
function backgroundToolChoices(bg) {
  if (!bg || !bg.tool || bg.tool_fixed) return [];
  const tools = appState.gameData?.tools || [];
  if (/or choose your own/i.test(bg.tool)) return [...tools];
  const found = [];
  const add = (tool, at) => { if (!found.some((f) => f.tool === tool)) found.push({ tool, at }); };
  for (const [category, list] of Object.entries(appState.gameData?.tool_categories || {})) {
    const at = bg.tool.indexOf(category);
    if (at !== -1) list.forEach((tool, i) => add(tool, at + i / 1000));
  }
  tools.forEach((tool) => { const at = bg.tool.indexOf(tool); if (at !== -1) add(tool, at); });
  return found.sort((a, b) => a.at - b.at).map((f) => f.tool);
}

/** Herramienta que da el background: la fija, la única posible o la elegida en el selector */
function backgroundToolFor(bg) {
  if (!bg) return '';
  if (bg.tool_fixed) return bg.tool_fixed;
  const choices = backgroundToolChoices(bg);
  if (choices.length === 1) return choices[0];
  const chosen = document.getElementById('backgroundTool')?.value || '';
  return choices.includes(chosen) ? chosen : '';
}

/**
 * Rellena el selector de herramienta con las opciones del background actual y deja
 * elegida `keep` si es una de ellas. Se oculta si no hay nada que elegir.
 */
function populateBackgroundToolOptions(keep) {
  const select = document.getElementById('backgroundTool');
  if (!select) return;
  const bg = findBackground(document.getElementById('backgroundSelect')?.value);
  const choices = backgroundToolChoices(bg);
  select.innerHTML = '';
  const empty = document.createElement('option');
  empty.value = '';
  empty.textContent = '— Elegir herramienta —';
  select.appendChild(empty);
  for (const tool of choices) {
    const opt = document.createElement('option');
    opt.value = tool;
    opt.textContent = tool;
    select.appendChild(opt);
  }
  select.value = choices.includes(keep) ? keep : '';
  select.title = bg?.tool || '';
  const label = select.closest('label');
  if (label) label.hidden = choices.length < 2;
}

/**
 * Aplica el background: marca las skills fijas, el feat (si no hay que elegir) y la
 * herramienta fija. Lo que haya que elegir queda indicado en el panel de info.
 */
function applyBackground(name) {
  const form = document.getElementById('sheetForm');
  const setCb = (group, value, checked) => {
    const cb = form.querySelector(`input[name="${group}"][value="${escapeAttr(value)}"]`);
    if (cb) cb.checked = checked;
    return !!cb;
  };

  // Deshace lo que marcó el background anterior
  backgroundApplied.skills.forEach(s => setCb('Skill Proficiency', s, false));
  backgroundApplied.feats.forEach(f => setCb('Feats and Professions', f, false));
  backgroundApplied.tools.forEach(t => setCb('Tool Proficiencies', t, false));
  removeEquipmentLines(backgroundApplied.equipment);
  backgroundApplied.credits.forEach(c => addCredits(-Number(c)));
  Object.keys(backgroundApplied).forEach(k => { backgroundApplied[k] = []; });

  populateBackgroundToolOptions(document.getElementById('backgroundTool')?.value || '');
  const bg = findBackground(name);
  if (bg) {
    const mark = (group, value, list) => {
      const cb = form.querySelector(`input[name="${group}"][value="${escapeAttr(value)}"]`);
      if (cb && !cb.checked) { cb.checked = true; list.push(value); }
    };
    if (bg.skills_fixed) bg.skill_options.forEach(s => mark('Skill Proficiency', s, backgroundApplied.skills));
    if (bg.feat_options.length === 1) mark('Feats and Professions', bg.feat_options[0], backgroundApplied.feats);
    const tool = backgroundToolFor(bg);
    if (tool) mark('Tool Proficiencies', tool, backgroundApplied.tools);

    // Equipo inicial elegido (A o B): objetos a Equipment, dinero a Credits
    const choice = document.getElementById('backgroundEquipment')?.value;
    const equipment = choice === 'A' ? bg.equipment_a : choice === 'B' ? bg.equipment_b : '';
    if (equipment) {
      const { items, money } = parseBackgroundEquipment(equipment, tool);
      backgroundApplied.equipment = appendEquipmentLines(items);
      if (money && addCredits(money)) backgroundApplied.credits = [String(money)];
    }
  }

  renderBackgroundInfo();
  AutoCalc.recalc();
  saveDraft();
}

// ============================================================
// EQUIPO INICIAL DE LA CLASE (v0.2)
// ============================================================

/** Lo que volcó el equipo inicial de la clase, para deshacerlo al cambiar de clase u opción */
const classApplied = { equipment: [], credits: [] };
/** Clave del borrador donde se guarda classApplied (no es un campo del formulario) */
const CLASS_APPLIED_KEY = '_classApplied';
const CLASS_EQUIPMENT_LETTERS = ['A', 'B', 'C', 'D'];

/** Restaura classApplied desde el borrador; si falta o no es válido, lo deja vacío */
function restoreClassApplied(saved) {
  Object.keys(classApplied).forEach((k) => {
    const list = saved && Array.isArray(saved[k]) ? saved[k] : [];
    classApplied[k] = list.filter((v) => typeof v === 'string');
  });
}

/** Opciones de equipo inicial de una clase: [{ letter, text }] */
function classEquipmentOptions(className) {
  const traits = appState.coreTraits?.[className];
  if (!traits) return [];
  return CLASS_EQUIPMENT_LETTERS
    .map((letter) => ({ letter, text: traits[`Starting_Equipment_${letter}`] }))
    .filter((o) => o.text);
}

/**
 * Rellena el selector de equipo inicial con las opciones de la clase actual
 * y deja elegida `keep` si esa letra existe en la clase.
 */
function populateClassEquipmentOptions(keep) {
  const select = document.getElementById('classEquipment');
  if (!select) return;
  const className = document.getElementById('classSelect')?.value || '';
  const options = classEquipmentOptions(className);
  select.innerHTML = '';
  const empty = document.createElement('option');
  empty.value = '';
  empty.textContent = !className ? '— Seleccionar clase primero —' : `— Elegir ${options.map((o) => o.letter).join(', ')} —`;
  select.appendChild(empty);
  for (const { letter, text } of options) {
    const { items } = parseBackgroundEquipment(text);
    const opt = document.createElement('option');
    opt.value = letter;
    opt.textContent = `Opción ${letter} (${items.length ? 'objetos + dinero' : 'solo dinero'})`;
    opt.title = text;
    select.appendChild(opt);
  }
  select.value = options.some((o) => o.letter === keep) ? keep : '';
  select.title = options.find((o) => o.letter === select.value)?.text
    || 'Equipo inicial de la clase: los objetos van a Equipment y el dinero a Credits';
}

/**
 * Vuelca a Equipment y Credits la opción de equipo inicial elegida para la clase,
 * quitando antes lo que había puesto la opción o clase anterior.
 */
function applyClassEquipment() {
  removeEquipmentLines(classApplied.equipment);
  classApplied.credits.forEach((c) => addCredits(-Number(c)));
  classApplied.equipment = [];
  classApplied.credits = [];

  const select = document.getElementById('classEquipment');
  const className = document.getElementById('classSelect')?.value || '';
  const option = classEquipmentOptions(className).find((o) => o.letter === select?.value);
  if (option) {
    const { items, money } = parseBackgroundEquipment(option.text);
    classApplied.equipment = appendEquipmentLines(items);
    if (money && addCredits(money)) classApplied.credits = [String(money)];
  }
  if (select) {
    select.title = option?.text || 'Equipo inicial de la clase: los objetos van a Equipment y el dinero a Credits';
  }
  saveDraft();
}

/**
 * Aplica Core Traits cuando se selecciona una clase
 * @param {string} className - Nombre de la clase
 */
function applyCoreTraits(className) {
  if (!appState.coreTraits || !className) return;

  const traits = appState.coreTraits[className];
  if (!traits) return;

  if (traits.Weapon_Proficiencies) autoProficiencies('Weapon', traits.Weapon_Proficiencies, isWeaponAllowed);
  if (traits.Tool_Proficiencies) autoProficiencies('Tool', traits.Tool_Proficiencies);
  // Armor Proficiency 1-4 = Light, Medium, Heavy, Shields (mismo orden que la hoja PDF)
  const training = (traits.Armor_Training || '').toLowerCase();
  ['light', 'medium', 'heavy', 'shield'].forEach((kind, i) => {
    const cb = document.querySelector(`input[name="Armor Proficiency ${i + 1}"]`);
    if (cb) cb.checked = training.includes(kind);
  });
  fillFirstAttacksWithEquipment(traits);
}

/**
 * Auto-selecciona proficiencias permitidas (genérica)
 * @param {string} type - Tipo: 'Weapon', 'Tool', 'Armor'
 * @param {string} proficiencies - String de proficiencias
 * @param {function} customMatcher - Función personalizada de matching (opcional)
 */
function autoProficiencies(type, proficiencies, customMatcher) {
  const checkboxes = document.querySelectorAll(`input[name="${type} Proficiencies"]`);
  if (!checkboxes.length) return;

  checkboxes.forEach(cb => {
    if (customMatcher) {
      cb.checked = customMatcher(cb.value, proficiencies);
    } else {
      // Herramientas: solo las que la clase da fijas. Las de "Choose X or Y" o
      // "one type of ... of your choice" las elige el jugador.
      const fixed = proficiencies
        .split(/,\s*(?:and\s+)?/)
        .map(t => t.trim())
        .filter(t => t && !/^choose\b|\bone (type|kind)\b|\bof your choice\b/i.test(t));
      cb.checked = fixed.some(t => t === cb.value);
    }
  });
}

/**
 * Matcher de armas a partir del texto "Weapon Proficiencies" de la clase, p. ej.
 * "Simple weapons, and Martial weapons that have the Finesse or Light property"
 */
function isWeaponAllowed(weapon, proficiencies) {
  const prof = proficiencies.toLowerCase();
  const allowSimple = prof.includes('simple');
  const allowMartial = prof.includes('martial');
  // Propiedades exigidas a las armas marciales ("that have the X or Y property")
  const req = prof.match(/martial weapons that have the (.+?) propert/);
  const martialProps = req ? req[1].split(/\s+or\s+|,\s*/).map(p => p.trim()).filter(Boolean) : null;

  if (weapon === 'Simple weapons') return allowSimple;
  if (weapon === 'Martial weapons') return allowMartial && !martialProps;

  const w = appState.gameData?.weapons || {};
  if ([...(w.simple_melee || []), ...(w.simple_ranged || [])].includes(weapon)) return allowSimple;
  if (![...(w.martial_melee || []), ...(w.martial_ranged || [])].includes(weapon)) return false;
  if (!allowMartial) return false;
  if (!martialProps) return true;
  const props = (appState.gameData?.weapon_properties?.[weapon] || []).map(p => p.toLowerCase());
  return martialProps.some(mp => props.some(p => p === mp || p.startsWith(mp + ' (')));
}

/**
 * Auto-llena los primeros ataques con el equipo initial
 * @param {object} traits - Core Traits de la clase
 */
function fillFirstAttacksWithEquipment(traits) {
  if (!traits.Starting_Equipment_A) return;

  const equipment = traits.Starting_Equipment_A;
  const weapons = extractWeaponsFromEquipment(equipment);

  const attackInputs = document.querySelectorAll('input[name^="Attack Name"]');
  weapons.forEach((weapon, idx) => {
    if (idx < attackInputs.length) {
      attackInputs[idx].value = weapon;
    }
  });
}

/**
 * Extrae armas del string Starting_Equipment_A
 * @param {string} equipmentStr - String de equipo inicial
 * @returns {array} Array de nombres de armas (máx 3)
 */
function extractWeaponsFromEquipment(equipmentStr) {
  // Usar datos del game_data si está disponible
  const allWeapons = [];
  if (appState.gameData?.weapons) {
    Object.values(appState.gameData.weapons).forEach(category => {
      if (Array.isArray(category)) allWeapons.push(...category);
    });
  }

  // Si no hay datos, usar lista fallback (simplificada)
  if (!allWeapons.length) {
    allWeapons.push(
      'Combat Knife', 'Combat Staff', 'Hatchet', 'Laser Carbine', 'Light Laser Pistol',
      'Combat Sword', 'Shotgun', 'Hand Cannon', 'Quickblade', 'Plasma Pistol',
      'Light Machine Gun', 'Assault Rifle', 'Laser Rifle', 'Concussion Maul'
    );
  }

  // Filtrar armas encontradas, limitar a 3 primeras
  return allWeapons.filter(w => equipmentStr.includes(w)).slice(0, 3);
}


/**
 * Llena las opciones de estilo de vida
 * @param {object} data - Datos del juego
 */
function populateLifestyle(data) {
  const select = document.querySelector('select[name="Lifestyle"]');
  if (!select) return;

  select.innerHTML = '<option value="">— Seleccionar —</option>';
  (data.lifestyles || []).forEach(ls => {
    const opt = document.createElement('option');
    opt.value = ls;
    opt.textContent = ls;
    select.appendChild(opt);
  });
}

// ============================================================
// GENERACIÓN DE SLOTS DINÁMICOS
// ============================================================

/**
 * Genera los slots de ataques (4 iniciales, dinámico)
 */
function generateAttackSlots() {
  const container = document.getElementById('attacks-container');
  if (!container) return;

  container.innerHTML = '';

  // Generar 4 slots iniciales
  const initialSlots = 4;
  for (let i = 0; i < initialSlots; i++) {
    addAttackSlot(i, false); // false = no agregar botón todavía
  }

  // Botón para agregar más ataques (crear después de los slots)
  createAddButton(container, 'attacks', CONFIG.maxAttacks);
}

/**
 * Agrega un slot de ataque individual
 * @param {number} index - Índice del ataque
 * @param {boolean} appendBtn - Si debe incluir botón "Agregar" después
 */
function addAttackSlot(index, appendBtn = false) {
  const container = document.getElementById('attacks-container');
  if (!container) return;

  const suffix = index === 0 ? '' : ` ${index}`;
  const row = document.createElement('div');
  row.className = 'attack-row';
  row.innerHTML = `
    <div class="grid-4">
      <label>Name<input type="text" name="Attack Name${suffix}" placeholder="Nombre"></label>
      <label>Bonus<input type="text" name="Attack Bonus${suffix}" placeholder="+0"></label>
      <label>Damage<input type="text" name="Attack Damage${suffix}" placeholder="1d8"></label>
      <label>Notes<input type="text" name="Attack Notes${suffix}" placeholder="Notas"></label>
      <label>Ammo<input type="text" name="Attack Ammo${suffix}" placeholder="—"></label>
      <button type="button" class="btn-small" onclick="this.parentElement.parentElement.remove(); return false;">✕ Clear</button>
    </div>
  `;
  container.appendChild(row);
}

/**
 * Genera los slots de facciones (3 iniciales, dinámico)
 * @param {object} data - Datos del juego
 */
function generateFactionSlots(data) {
  const container = document.getElementById('factions-container');
  if (!container) return;

  container.innerHTML = '';
  const datalist = document.createElement('datalist');
  datalist.id = 'factionList';
  (data.factions || []).forEach(f => {
    const opt = document.createElement('option');
    opt.value = f;
    datalist.appendChild(opt);
  });
  container.appendChild(datalist);

  // Generar 3 slots iniciales
  const initialSlots = 3;
  for (let i = 0; i < initialSlots; i++) {
    addFactionSlot(i);
  }

  // Botón para agregar más facciones
  createAddButton(container, 'factions', CONFIG.maxFactions);
}

/**
 * Agrega un slot de facción individual
 * @param {number} index - Índice de la facción
 */
function addFactionSlot(index) {
  const container = document.getElementById('factions-container');
  if (!container) return;

  const suffix = index === 0 ? '' : ` ${index}`;
  const row = document.createElement('div');
  row.className = 'faction-row';
  row.innerHTML = `
    <div class="grid-2">
      <label>Faction Name<input type="text" name="Faction${suffix}" list="factionList" placeholder="Facción"></label>
      <label>Score<input type="number" name="Faction Score${suffix}" placeholder="0"></label>
      <button type="button" class="btn-small" onclick="this.parentElement.parentElement.remove(); return false;">✕ Clear</button>
    </div>
  `;
  container.appendChild(row);
}

/**
 * Crea un botón "Agregar" genérico para contenedores dinámicos
 * @param {HTMLElement} container - Contenedor donde agregar el botón
 * @param {string} type - Tipo: 'attacks' o 'factions'
 * @param {number} maxItems - Máximo de items permitidos
 */
function createAddButton(container, type, maxItems) {
  const isAttack = type === 'attacks';
  const btnText = isAttack ? '+ Agregar Ataque' : '+ Agregar Facción';
  const rowClass = isAttack ? '.attack-row' : '.faction-row';
  const addFn = isAttack ? addAttackSlot : addFactionSlot;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn-secondary';
  btn.textContent = btnText;
  const nameBase = isAttack ? 'Attack Name' : 'Faction';
  btn.addEventListener('click', () => {
    const count = container.querySelectorAll(rowClass).length;
    if (count < maxItems) {
      let index = 0;
      while (container.querySelector(`[name="${nameBase}${pdfSuffix(index)}"]`)) index++;
      addFn(index);
    } else {
      showToast(`Máximo ${maxItems} ${type}`, 'warning');
    }
  });
  container.appendChild(btn);
}

/**
 * Genera los slots de objetos mágicos
 * @param {object} data - Datos del juego
 */
function generateMagicItemSlots(data) {
  const container = document.getElementById('magic-items-container');
  if (!container) return;

  container.innerHTML = '';
  for (let i = 0; i < CONFIG.maxMagicItems; i++) {
    const suffix = i === 0 ? '' : ` ${i}`;
    const suffix1 = i === 0 ? ' 1' : ` ${i+1}`;
    const row = document.createElement('label');
    row.innerHTML = `
      Magic Item ${i+1}<input type="text" name="Magic Item${suffix}" placeholder="Objeto mágico">
    `;
    container.appendChild(row);
  }
}

/**
 * Genera los slots de hechizos
 */
function addSpellSlot() {
  const container = document.getElementById('spells-container');
  if (!container) return;

  const count = container.querySelectorAll('.spell-row').length + 1;
  const row = document.createElement('div');
  row.className = 'spell-row';
  row.innerHTML = `
    <h5>Spell ${count}</h5>
    <div class="grid-4">
      <label>Name<input type="text" name="Spell Name ${count}" placeholder="Nombre"></label>
      <label>Level<input type="text" name="Spell Level ${count}" placeholder="0"></label>
      <label>Casting Time<input type="text" name="Spell Casting Time ${count}" placeholder="1 action"></label>
      <label>Range<input type="text" name="Spell Range ${count}" placeholder="60 ft"></label>
      <label>Features<input type="text" name="Spell Features ${count}" placeholder="Efectos"></label>
      <label>School<input type="text" name="Spell School ${count}" placeholder="Evocación"></label>
      <label>Notes<input type="text" name="Spell Notes ${count}" placeholder="Notas"></label>
      <label>Page<input type="text" name="Spell Page ${count}" placeholder="Pág."></label>
    </div>
  `;
  container.appendChild(row);
}

function generateSpellSlots() {
  const container = document.getElementById('spells-container');
  if (!container) return;

  container.innerHTML = '';
  // Inicializar con un único slot
  addSpellSlot();
}

// ============================================================
// SUBCASE DROPDOWN
// ============================================================

/**
 * Configura el dropdown de subcases
 * @param {object} data - Datos del juego
 */
function setupSubclassDropdown(data) {
  const classSelect = document.getElementById('classSelect');
  const subclassSelect = document.getElementById('subclassSelect');

  if (!classSelect || !subclassSelect) return;

  const subclasses = data.subclasses || {};

  function updateSubclasses() {
    const selectedClass = classSelect.value;
    subclassSelect.innerHTML = '<option value="">— Seleccionar —</option>';
    if (selectedClass && subclasses[selectedClass]) {
      subclasses[selectedClass].forEach(sub => {
        const opt = document.createElement('option');
        opt.value = sub;
        opt.textContent = sub;
        subclassSelect.appendChild(opt);
      });
    } else {
      subclassSelect.innerHTML = '<option value="">— Seleccionar clase primero —</option>';
    }
  }

  classSelect.addEventListener('change', updateSubclasses);
  updateSubclasses();
}

// ============================================================
// FILTRO DE FEATS POR HOMEWORLD
// ============================================================

/**
 * Determina si un feat cumple el prerequisito de homeworld
 * @param {string} prereq - Prerequisito (ej: "Rocky Homeworld", "Luminous or Starry Homeworld")
 * @param {array} homeworldTags - Tags del homeworld seleccionado
 * @returns {boolean} true si el feat es visible para este homeworld
 */
function matchesHomeworld(prereq, homeworldTags) {
  if (!prereq || !prereq.trim()) return true;
  if (!homeworldTags || homeworldTags.length === 0) return true;

  const cleanPrereq = prereq.replace(/\s+Homeworld$/i, '');
  const requiredTags = cleanPrereq
    .split(/,?\s+or\s+|,\s*/)
    .map(tag => tag.trim())
    .filter(tag => tag.length > 0);

  return requiredTags.some(tag => homeworldTags.includes(tag));
}

/**
 * Configura el filtro de feats por homeworld
 */
function setupFeatsFilter() {
  const homeworldSelect = document.getElementById('homeworldSelect');
  if (!homeworldSelect) return;

  const homeworldInfo = document.getElementById('homeworldInfo');
  const featsContainer = getFieldBlockByLabel('Feats and Professions');
  if (!featsContainer) return;

  // Asignar a variables globales para que filterFeats pueda acceder
  window._homeworldSelect = homeworldSelect;
  window._homeworldInfo = homeworldInfo;
  window._featsContainer = featsContainer;

  function filterFeats() {
    const selected = homeworldSelect.value;
    if (!selected) {
      featsContainer.querySelectorAll('.checkbox-label').forEach(el => {
        el.style.display = '';
      });
      if (homeworldInfo) {
        homeworldInfo.innerHTML = '<span class="hw-detail">Filtro de feats: — Seleccionar —</span>';
      }
      return;
    }

    const worlds = appState.gameData?.worlds || [];
    const w = worlds.find(x => x.name === selected);
    if (!w) return;

    const homeworldTags = w.aspects || [];
    const featLabels = featsContainer.querySelectorAll('.checkbox-label');
    let visibleCount = 0;

    featLabels.forEach(el => {
      const prereq = el.title || '';
      const matches = matchesHomeworld(prereq, homeworldTags);
      el.style.display = matches ? '' : 'none';
      if (matches) visibleCount++;
    });

    if (homeworldInfo) {
      let html = `<strong>${sanitizeHtml(w.name)}</strong>\n`;
      html += `<span class="hw-tags">${sanitizeHtml((w.aspects || []).join(' · '))}</span>\n`;
      html += `<span class="hw-detail">Homeworld of: ${sanitizeHtml(w.homeworld_of || '')}</span>\n`;
      if (w.faction) {
        html += `<span class="hw-detail">Faction: ${sanitizeHtml(w.faction)}</span>\n`;
      }
      html += `<span class="hw-detail">Feats visibles: ${visibleCount} de ${featLabels.length}</span>`;
      homeworldInfo.innerHTML = html;
      homeworldInfo.classList.add('visible');
    }
  }

  // Exponer filterFeats globalmente (setupEventListeners no puede acceder al scope local)
  window.filterFeats = filterFeats;

  homeworldSelect.addEventListener('change', filterFeats);
  filterFeats();
}

// ============================================================
// AUTO-CÁLCULO
// ============================================================

/**
 * Calcula las estadísticas iniciales
 */
function calculateInitialStats() {
  const levelEl = document.querySelector('[name="Level"]');
  if (!levelEl) return;

  const level = parseInt(levelEl.value, 10) || 1;
  const pbEl = document.getElementById('profBonusValue');
  if (pbEl) {
    const pb = AutoCalc.proficiency(level);
    pbEl.textContent = '+' + pb;
  }
}

// ============================================================
// VALIDACIÓN
// ============================================================

/**
 * Valida los campos en tiempo real
 * @param {Event} e - Evento
 */
function validateFields(e) {
  const field = e.target;
  if (field.tagName === 'INPUT' || field.tagName === 'TEXTAREA') {
    if (field.hasAttribute('required') && field.value.trim() === '') {
      field.classList.add('invalid');
      field.classList.remove('valid');
    } else if (field.value.trim() !== '') {
      field.classList.add('valid');
      field.classList.remove('invalid');
    } else {
      field.classList.remove('valid', 'invalid');
    }
  }
}

// ============================================================
// AUTO-GUARDADO (DEBOUNCE)
// ============================================================

/**
 * Crea un decorador de debounce
 * @param {Function} func - Función a debocear
 * @param {number} wait - Tiempo de espera en ms
 * @returns {Function} Función debounceada
 */
function debounce(func, wait) {
  let timeout;
  return function(...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

// ============================================================
// EXPORTACIÓN / IMPORTACIÓN DE JSON
// ============================================================

/**
 * Exporta el personaje como archivo JSON
 */
function exportCharacter() {
  const form = document.getElementById('sheetForm');
  if (!form) return;

  const data = collectFormValues(form);
  const charName = form.querySelector('[name="Character Name"]')?.value || CONFIG.defaultCharName;
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${charName.replace(/[^a-zA-Z0-9_-]/g, '_')}_${CONFIG.exportPrefix}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`Personaje exportado: ${a.download}`);
}

/**
 * Importa un personaje desde un archivo JSON
 * @param {File} file - Archivo a importar
 */
function importCharacter(file) {
  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = JSON.parse(e.target.result);
      if (typeof data !== 'object' || data === null) {
        throw new Error('El archivo no contiene datos JSON válidos.');
      }

      const form = document.getElementById('sheetForm');

      // El equipo de la clase viene ya escrito en el JSON: el cambio de clase no debe volcarlo otra vez
      Object.keys(classApplied).forEach(k => { classApplied[k] = []; });
      const classEquipmentSel = document.getElementById('classEquipment');
      if (classEquipmentSel) classEquipmentSel.value = '';

      // Clase y homeworld primero: regeneran subclases, skills y feats disponibles
      for (const key of ['Class', 'Homeworld']) {
        const sel = form.querySelector(`[name="${key}"]`);
        if (sel && data[key] !== undefined) {
          sel.value = data[key];
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }

      // Vacía y renumbera las filas dinámicas existentes (el cambio de clase acaba de
      // auto-llenar ataques) para que los nombres coincidan con los del JSON
      [['#attacks-container .attack-row', pdfSuffix], ['#factions-container .faction-row', pdfSuffix],
        ['#spells-container .spell-row', (k) => ` ${k + 1}`]].forEach(([selector, key]) => {
        form.querySelectorAll(selector).forEach((row, k) => {
          row.querySelectorAll('[name]').forEach((el) => {
            el.name = el.name.replace(/ \d+$/, '') + key(k);
            el.value = '';
          });
        });
      });

      // Crea las filas dinámicas que hagan falta
      const rowsNeeded = (re) => Object.keys(data).reduce((max, k) => {
        const m = k.match(re);
        return m ? Math.max(max, (m[1] ? parseInt(m[1], 10) : 0) + 1) : max;
      }, 0);
      const ensureRows = (selector, needed, add) => {
        let have = form.querySelectorAll(selector).length;
        while (have < needed) { add(have); have++; }
      };
      ensureRows('#attacks-container .attack-row', rowsNeeded(/^Attack Name(?: (\d+))?$/), addAttackSlot);
      ensureRows('#factions-container .faction-row', rowsNeeded(/^Faction(?: (\d+))?$/), addFactionSlot);
      ensureRows('#spells-container .spell-row', rowsNeeded(/^Spell Name (\d+)$/) - 1, () => addSpellSlot());

      // Los checkboxes que no aparezcan en el JSON quedan desmarcados
      form.querySelectorAll('input[type="checkbox"]').forEach((cb) => { cb.checked = false; });
      for (const [key, value] of Object.entries(data)) {
        const els = form.querySelectorAll(`[name="${escapeAttr(key)}"]`);
        // El formato antiguo guardaba un booleano por grupo, sin decir qué casillas: se ignora
        if (!Array.isArray(value) && els.length > 1 && els[0].type === 'checkbox') continue;
        els.forEach((el) => {
          if (el.type === 'checkbox') {
            el.checked = Array.isArray(value) ? value.includes(el.value) : !!value;
          } else if (el.name !== 'Class' && el.name !== 'Homeworld') {
            el.value = value;
          }
        });
      }

      Object.keys(backgroundApplied).forEach(k => { backgroundApplied[k] = []; });
      populateBackgroundToolOptions(data['Background Tool'] || '');
      renderBackgroundInfo();
      showToast('Personaje importado correctamente.');
      AutoCalc.recalc();
    } catch (err) {
      showToast('Error al importar: ' + err.message);
    }
  };
  reader.readAsText(file);
}

/**
 * Muestra un toast de notificación
 * @param {string} message - Mensaje a mostrar
 */
function showToast(message) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.style.cssText = `
      position:fixed;bottom:20px;left:50%;transform:translateX(-50%);
      background:var(--accent);color:#000;padding:10px 20px;border-radius:6px;
      font-size:0.9rem;z-index:9999;box-shadow:0 2px 8px rgba(0,0,0,0.3);
    `;
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.style.opacity = '1';
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// Generación de PDF usando pdf-lib (acceso directo desde el botón)
// ============================================================
// MAPEO FORMULARIO -> PLANTILLA PDF (hoja v0.2)
// Los nombres de campo de la plantilla son posicionales: "Score STR 1" es DEX,
// "Skill 1" es el modificador de Acrobatics, etc. Ver Neon_Odyssey_reference.
// ============================================================

const PDF_ABILITIES = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
const PDF_SKILLS = [
  ['Acrobatics', 'DEX'], ['Animal Handling', 'WIS'], ['Arcana', 'INT'], ['Athletics', 'STR'],
  ['Computers', 'INT'], ['Deception', 'CHA'], ['History', 'INT'], ['Insight', 'WIS'],
  ['Intimidation', 'CHA'], ['Investigation', 'INT'], ['Medicine', 'WIS'], ['Nature', 'INT'],
  ['Perception', 'WIS'], ['Performance', 'CHA'], ['Persuasion', 'CHA'], ['Religion', 'INT'],
  ['Sleight of Hand', 'DEX'], ['Stealth', 'DEX'], ['Survival', 'WIS'], ['Technology', 'INT'],
];
// Fila visual de skill -> número del campo de texto "Skill N" (0 = "Skill")
const PDF_SKILL_MOD_FIELDS = [1, 0, 3, 2, 5, 4, 9, 6, 10, 7, 11, 8, 15, 12, 16, 13, 17, 14, 19, 18];
// Fila visual de conjuro -> número de los campos "Spell * N"
const PDF_SPELL_ROWS = [1, 2, 3, 4, 5, 7, 6, 8, 9, 13, 11, 15, 10, 14, 12, 16, 17, 21, 19, 23, 18, 22, 20, 24, 25, 29, 27, 31, 26, 30, 28, 32];
const PDF_SPELL_FIELDS = ['Name', 'Level', 'Casting Time', 'Range', 'Features', 'School', 'Notes', 'Page'];
const PDF_ATTACK_ROWS = 10;
const PDF_FACTION_ROWS = 12;
const PDF_CASTING_ABILITY = { INT: 'Spellcasting Ability 1', WIS: 'Spellcasting Ability 2', CHA: 'Spellcasting Ability 3' };

const pdfSuffix = (n) => (n === 0 ? '' : ` ${n}`);
const signed = (n) => (n >= 0 ? '+' : '') + n;

// Features and Traits (pág. 1) continúa en "Features and Traits 2" (pág. 4)
const FEATURES_OVERFLOW = {
  main: 'Features and Traits',
  extra: 'Features and Traits 2',
  fontSize: 9,
  moreNote: '(continued on page 4)',
  contNote: 'Features and Traits (cont.)',
};

/**
 * Caja de texto útil de un campo multilínea, igual que la calcula pdf-lib al dibujar
 * la apariencia: el rectángulo menos el borde y 1 pt de relleno por lado.
 */
function fieldTextBox(field) {
  const widget = field.acroField.getWidgets()[0];
  const rect = widget.getRectangle();
  const inset = (widget.getBorderStyle()?.getWidth() ?? 1) + 1;
  return { width: rect.width - 2 * inset, height: rect.height - 2 * inset };
}

/**
 * Parte `text` en líneas que caben en `width`, con el mismo criterio que
 * PDFLib.layoutMultilineText (cada salto de línea es un párrafo; dentro de un párrafo
 * se corta por el último espacio que cabe; una palabra más ancha que la caja queda
 * entera). pdf-lib lo hace con un coste que crece muy deprisa con la longitud del
 * párrafo (900 palabras ≈ 6 s); este recorrido es lineal.
 * Devuelve { text, end } por línea, con `end` = posición en `text` donde acaba.
 */
function wrapLines(text, font, fontSize, width) {
  const widthOf = (str) => font.widthOfTextAtSize(str, fontSize);
  const lines = [];
  const paraRe = /[^\r\n]*(\r\n|\r|\n|$)/g;
  let m;
  while ((m = paraRe.exec(text)) !== null) {
    const pStart = m.index;
    const pText = m[0].slice(0, m[0].length - m[1].length);
    const words = [...pText.matchAll(/\S+/g)];
    if (!words.length) {
      lines.push({ text: '', end: pStart + pText.length });
    } else {
      let first = 0;
      while (first < words.length) {
        const from = words[first].index;
        // Como pdf-lib: si ni la primera palabra cabe, el resto del párrafo va en una línea
        if (widthOf(words[first][0]) > width) {
          const end = words[words.length - 1].index + words[words.length - 1][0].length;
          lines.push({ text: pText.slice(from, end), end: pStart + end });
          break;
        }
        let last = first;
        while (last + 1 < words.length) {
          const next = words[last + 1];
          if (widthOf(pText.slice(from, next.index + next[0].length)) > width) break;
          last++;
        }
        const end = words[last].index + words[last][0].length;
        lines.push({ text: pText.slice(from, end), end: pStart + end });
        first = last + 1;
      }
    }
    if (!m[1]) break; // último párrafo
  }
  return lines;
}

/** Líneas que caben en un campo a ese tamaño (pdf-lib usa un interlineado de 1,2 × altura) */
function fieldLineCapacity(field, font, fontSize) {
  return Math.floor(fieldTextBox(field).height / (font.heightAtSize(fontSize) * 1.2));
}

/**
 * Fija el tamaño de letra de un campo de texto. pdf-lib 1.11 no tiene setFontSize,
 * así que se reescribe el operador "Tf" del /DA en el campo y en sus widgets
 * (es lo que lee el generador de apariencias).
 */
function setFieldFontSize(PDFLib, field, fontSize) {
  if (typeof field.setFontSize === 'function') {
    field.setFontSize(fontSize);
    return;
  }
  const DA = PDFLib.PDFName.of('DA');
  const dicts = [field.acroField.dict, ...field.acroField.getWidgets().map((w) => w.dict)];
  for (const dict of new Set(dicts)) {
    const da = dict.lookup(DA);
    const current = da ? da.decodeText?.() ?? da.asString?.() ?? '' : '';
    const next = /[\d.]+\s+Tf/.test(current)
      ? current.replace(/[\d.]+(\s+Tf)/, `${fontSize}$1`)
      : `/Helv ${fontSize} Tf 0 g`;
    dict.set(DA, PDFLib.PDFString.of(next));
  }
}

/**
 * Reparte Features and Traits entre la página 1 y la página 4 si no cabe.
 * Si cabe, el texto se deja tal cual. Si no, ambas cajas reciben el texto ya partido
 * en líneas (así pdf-lib no tiene que volver a partirlo): la pág. 1 hasta donde cabe
 * más "(continued on page 4)", y la pág. 4 el resto, reajustado a su ancho.
 * Modifica `pdfValues` y fija el tamaño de letra de ambos campos.
 */
function splitFeaturesOverflow(PDFLib, formPdf, font, pdfValues) {
  const { main, extra, fontSize, moreNote, contNote } = FEATURES_OVERFLOW;
  const text = pdfValues[main];
  if (!text) return;
  let mainField, extraField;
  try {
    mainField = formPdf.getTextField(main);
    extraField = formPdf.getTextField(extra);
  } catch {
    return; // plantilla sin la página 4: se deja como estaba
  }
  setFieldFontSize(PDFLib, mainField, fontSize);
  setFieldFontSize(PDFLib, extraField, fontSize);

  const capacity = fieldLineCapacity(mainField, font, fontSize);
  const lines = wrapLines(text, font, fontSize, fieldTextBox(mainField).width);
  if (lines.length <= capacity) return;

  const head = lines.slice(0, capacity - 1); // una línea para la nota de continuación
  const cut = head.length ? head[head.length - 1].end : 0;
  // Lo que sigue al corte: sin el espacio o salto de línea que lo separaba
  const rest = text.slice(cut).replace(/^[ \t]*(\r\n|\r|\n)?/, '');
  const extraText = [contNote, rest, pdfValues[extra]].filter(Boolean).join('\n');
  const extraLines = wrapLines(extraText, font, fontSize, fieldTextBox(extraField).width);

  pdfValues[main] = [...head.map((l) => l.text), moreNote].join('\n');
  pdfValues[extra] = extraLines.map((l) => l.text).join('\n');

  const extraCapacity = fieldLineCapacity(extraField, font, fontSize);
  if (extraLines.length > extraCapacity) {
    console.warn(`Features and Traits no cabe ni con la página 4: se cortan ${extraLines.length - extraCapacity} líneas.`);
  }
}

/**
 * Recopila los valores del formulario. Los checkboxes se agrupan en arrays por nombre.
 * Las filas dinámicas (ataques, facciones, conjuros) se renumeran en orden de pantalla,
 * para que borrar una fila no deje huecos ni nombres duplicados.
 */
function collectFormValues(form) {
  const values = {};
  const rowSets = [
    { selector: '#attacks-container .attack-row', key: (k) => pdfSuffix(k) },
    { selector: '#factions-container .faction-row', key: (k) => pdfSuffix(k) },
    { selector: '#spells-container .spell-row', key: (k) => ` ${k + 1}` },
  ];
  const inRows = new Set();
  for (const { selector, key } of rowSets) {
    let k = 0;
    for (const row of form.querySelectorAll(selector)) {
      const inputs = Array.from(row.querySelectorAll('[name]'));
      inputs.forEach((el) => inRows.add(el));
      if (!inputs.some((el) => el.value.trim() !== '')) continue;
      inputs.forEach((el) => { values[el.name.replace(/ \d+$/, '') + key(k)] = el.value; });
      k++;
    }
  }

  for (const el of form.elements) {
    if (!el.name || inRows.has(el)) continue;
    if (el.type === 'checkbox') {
      if (el.checked) (values[el.name] = values[el.name] || []).push(el.value);
    } else if (el.type === 'radio') {
      if (el.checked) values[el.name] = el.value;
    } else if (el.type === 'select-multiple') {
      values[el.name] = Array.from(el.selectedOptions, (o) => o.value);
    } else if (el.type !== 'file') {
      values[el.name] = el.value;
    }
  }
  return values;
}

/**
 * Traduce los valores del formulario a { nombreCampoPDF: string | boolean }.
 */
function buildPdfValues(v) {
  const out = {};
  const text = (k) => (v[k] ?? '').toString().trim();
  const checked = (k) => Array.isArray(v[k]) && v[k].length > 0;
  const list = (k) => (Array.isArray(v[k]) ? v[k] : []).join(', ');

  ['Character Name', 'Player', 'Class', 'Subclass', 'Species', 'Homeworld', 'Level', 'XP',
    'Size', 'Speed', 'Armor', 'Initiative', 'HP Max', 'HP Temp', 'HD Max', 'HD Spent',
    'Resistances', 'Equipment',
    'Spell Attack Bonus', 'Spell Save DC', 'Spellcasting Modifier'].forEach((k) => { out[k] = text(k); });

  // La hoja v0.2 no tiene casilla de Background: va como primera línea de Features and Traits
  out['Features and Traits'] = [text('Background') && `Background: ${text('Background')}`, text('Features and Traits')]
    .filter(Boolean).join('\n');

  const pb = AutoCalc.proficiency(parseInt(v.Level, 10) || 1);
  const mods = {};
  PDF_ABILITIES.forEach((ab, i) => {
    const score = parseInt(v[`Score ${ab}`], 10);
    mods[ab] = Number.isNaN(score) ? 0 : AutoCalc.mod(score);
    out[`Score STR${pdfSuffix(i)}`] = text(`Score ${ab}`);
    out[`Mod STR${pdfSuffix(i)}`] = Number.isNaN(score) ? '' : signed(mods[ab]);
    out[`Save STR${pdfSuffix(i)}`] = text(`Save ${ab}`);
    out[`Ability Save${pdfSuffix(i)}`] = checked(`Ability Save ${ab}`);
  });
  out['Score STR 6'] = signed(pb);

  const prof = v['Skill Proficiency'] || [];
  const exp = v['Skill Expertise'] || [];
  PDF_SKILLS.forEach(([name, ab], i) => {
    const isExp = exp.includes(name);
    const isProf = isExp || prof.includes(name);
    const mod = mods[ab] + (isExp ? 2 * pb : isProf ? pb : 0);
    out[`Skills${pdfSuffix(i)}`] = isProf;
    out[`Skills ${20 + i}`] = isExp;
    out[`Skill${pdfSuffix(PDF_SKILL_MOD_FIELDS[i])}`] = signed(mod);
    if (name === 'Perception') out['Score STR 7'] = String(10 + mod);
  });

  for (let i = 0; i < PDF_ATTACK_ROWS; i++) {
    const s = pdfSuffix(i);
    out[`Attack Name${s}`] = text(`Attack Name${s}`);
    out[`Attack Bonus${s}`] = text(`Attack Bonus${s}`);
    out[`Attack Damage${s}`] = text(`Attack Damage${s}`);
    out[`Attack Notes${s}`] = text(`Attack Notes${s}`);
    out[`Attack Notes ${10 + i}`] = text(`Attack Ammo${s}`);
  }
  for (let i = 0; i < PDF_FACTION_ROWS; i++) {
    out[`Faction${pdfSuffix(i)}`] = text(`Faction${pdfSuffix(i)}`);
    out[`Faction Score${pdfSuffix(i)}`] = text(`Faction Score${pdfSuffix(i)}`);
  }
  for (let i = 0; i < 6; i++) {
    out[`Magic Item${pdfSuffix(i)}`] = text(`Magic Item${pdfSuffix(i)}`);
    out[`Magic Item Attunement ${i + 1}`] = checked(`Magic Item Attunement ${i + 1}`);
  }
  for (let i = 1; i <= 4; i++) out[`Armor Proficiency ${i}`] = checked(`Armor Proficiency ${i}`);

  // Una categoría completa se resume ("Simple weapons") para que quepa en la línea del PDF
  const chosen = new Set(v['Weapon Proficiencies'] || []);
  const W = appState.gameData?.weapons || {};
  const weaponText = [['Simple weapons', ['simple_melee', 'simple_ranged']], ['Martial weapons', ['martial_melee', 'martial_ranged']]]
    .flatMap(([label, keys]) => {
      const all = keys.flatMap((k) => W[k] || []);
      if (all.length && all.every((n) => chosen.has(n))) return [label];
      return all.filter((n) => chosen.has(n));
    });
  out['Weapon Proficiencies'] = weaponText.join(', ');
  out['Tool Proficiencies'] = list('Tool Proficiencies');
  out['Languages'] = list('Languages');
  out['Feats and Professions'] = list('Feats and Professions');
  // En la hoja v0.2 la caja grande de notas se llama "Feats and Professions 1";
  // "Notes" es el rombo de créditos.
  out['Feats and Professions 1'] = [text('Notes'), text('Skill') && `Skills: ${text('Skill')}`]
    .filter(Boolean).join('\n\n');
  // Caja "Galactic Notes & Lifestyle"; "Notes" es el rombo de créditos dentro de ella
  out['Lifestyle'] = [text('Lifestyle') && `Lifestyle: ${text('Lifestyle')}`, text('Galactic Notes')]
    .filter(Boolean).join('\n');
  out['Notes'] = text('Credits');

  PDF_SPELL_ROWS.forEach((fieldNo, row) => {
    PDF_SPELL_FIELDS.forEach((f) => { out[`Spell ${f} ${fieldNo}`] = text(`Spell ${f} ${row + 1}`); });
  });
  const casting = text('Spellcasting Ability');
  Object.entries(PDF_CASTING_ABILITY).forEach(([ab, field]) => { out[field] = casting === ab; });

  return out;
}

async function generatePDF() {
  const form = document.getElementById('sheetForm');
  if (!form) {
    showError('No se encontró el formulario #sheetForm.');
    return;
  }

  // 1) Recopila los valores del formulario y los traduce a campos de la plantilla
  const values = collectFormValues(form);
  const pdfValues = buildPdfValues(values);

  // 2) Carga la plantilla PDF
  let templateBytes;
  try {
    const res = await fetch(`${CONFIG.templatePdf}?v=${CONFIG.dataVersion}`);
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar ${CONFIG.templatePdf}`);
    templateBytes = await res.arrayBuffer();
  } catch (err) {
    showError(`No se pudo cargar la plantilla PDF: ${err.message}`);
    return;
  }

  try {
    const PDFLib = window.PDFLib;
    if (!PDFLib) {
      showError('pdf-lib no está cargado. Verifica tu conexión a internet.');
      return;
    }

    // 3) Carga la plantilla y rellena los campos AcroForm
    const pdfDoc = await PDFLib.PDFDocument.load(templateBytes);
    const formPdf = pdfDoc.getForm();
    const fields = formPdf.getFields();
    const helvetica = await pdfDoc.embedFont(PDFLib.StandardFonts.Helvetica);

    // Lo que no cabe en Features and Traits (pág. 1) continúa en la pág. 4
    splitFeaturesOverflow(PDFLib, formPdf, helvetica, pdfValues);

    for (const field of fields) {
      const value = pdfValues[field.getName()];
      if (value === undefined) continue;
      if (field instanceof PDFLib.PDFCheckBox) {
        value ? field.check() : field.uncheck();
      } else if (field instanceof PDFLib.PDFTextField && value !== '') {
        // Los campos de una línea (p. ej. Resistances) no admiten saltos de línea
        const str = field.isMultiline() ? String(value) : String(value).replace(/\s*\n+\s*/g, ', ');
        field.setText(str);
      }
    }
    const missing = Object.keys(pdfValues).filter((n) => !fields.some((f) => f.getName() === n));
    if (missing.length) console.warn('Campos sin destino en la plantilla PDF:', missing);

    // 4) Genera las apariencias (mejor esfuerzo; no rompe si falla)
    try {
      for (const field of fields) {
        if (field instanceof PDFLib.PDFTextField && !field.isRichFormatted()) {
          field.defaultUpdateAppearances(helvetica);
        } else if (field instanceof PDFLib.PDFCheckBox) {
          field.defaultUpdateAppearances();
        }
      }
    } catch (e) {
      console.warn('No se pudieron actualizar todas las apariencias:', e.message);
    }

    if (document.getElementById('flattenPDF')?.checked) formPdf.flatten();

    // 5) Serializa el PDF (con updateFieldAppearances:false para evitar la
    //    actualización automática que falla con campos rich-text de la plantilla)
    const pdfBytes = await pdfDoc.save({ updateFieldAppearances: false });

    // 6) Muestra la vista previa; la descarga se hace desde ahí
    const charName = values['Character Name'] || CONFIG.defaultCharName;
    const safeName = charName.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
    openPdfPreview(pdfBytes, `${safeName}_Neon_Odyssey.pdf`);
  } catch (err) {
    console.error('Error generando el PDF:', err);
    showError(`Error generando el PDF: ${err.message}`);
  }
}

// ============================================================
// VISTA PREVIA DEL PDF
// ============================================================

/** PDF que se está previsualizando: { url, fileName } (la URL blob se libera al cerrar) */
const pdfPreview = { url: null, fileName: '' };

/**
 * Abre el diálogo de vista previa con el PDF generado. El navegador lo muestra con su
 * visor integrado; si no tiene (p. ej. Chrome en Android, navigator.pdfViewerEnabled
 * = false), el diálogo ofrece descargarlo o abrirlo en otra pestaña.
 */
function openPdfPreview(pdfBytes, fileName) {
  const dialog = document.getElementById('pdfPreview');
  if (!dialog) {
    // Sin el diálogo en la página: descarga directa, como antes
    pdfPreview.url = URL.createObjectURL(new Blob([pdfBytes], { type: 'application/pdf' }));
    pdfPreview.fileName = fileName;
    downloadPreviewPdf();
    releasePdfPreview();
    return;
  }

  releasePdfPreview();
  pdfPreview.url = URL.createObjectURL(new Blob([pdfBytes], { type: 'application/pdf' }));
  pdfPreview.fileName = fileName;

  const canEmbed = navigator.pdfViewerEnabled !== false;
  const frame = document.getElementById('pdfPreviewFrame');
  frame.hidden = !canEmbed;
  frame.src = canEmbed ? `${pdfPreview.url}#view=FitH` : 'about:blank';
  document.getElementById('pdfPreviewNoViewer').hidden = canEmbed;
  dialog.classList.toggle('no-viewer', !canEmbed);
  document.getElementById('pdfPreviewName').textContent = fileName;
  document.getElementById('pdfPreviewOpen').href = pdfPreview.url;

  if (typeof dialog.showModal === 'function') {
    if (!dialog.open) dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }
  document.getElementById('pdfPreviewDownload')?.focus();
}

/** Descarga el PDF de la vista previa */
function downloadPreviewPdf() {
  if (!pdfPreview.url) return;
  const a = document.createElement('a');
  a.href = pdfPreview.url;
  a.download = pdfPreview.fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast(`PDF descargado: ${pdfPreview.fileName}`);
}

/** Cierra el diálogo de vista previa */
function closePdfPreview() {
  const dialog = document.getElementById('pdfPreview');
  if (!dialog) return;
  if (typeof dialog.close === 'function' && dialog.open) dialog.close();
  else dialog.removeAttribute('open');
  releasePdfPreview();
}

/** Libera la URL blob del PDF y vacía el visor */
function releasePdfPreview() {
  const frame = document.getElementById('pdfPreviewFrame');
  if (frame) frame.src = 'about:blank';
  // La descarga puede seguir leyendo la URL un instante: se libera un poco después
  if (pdfPreview.url) {
    const url = pdfPreview.url;
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  pdfPreview.url = null;
}

function setupPdfPreview() {
  const dialog = document.getElementById('pdfPreview');
  if (!dialog) return;
  document.getElementById('pdfPreviewDownload')?.addEventListener('click', downloadPreviewPdf);
  document.getElementById('pdfPreviewClose')?.addEventListener('click', closePdfPreview);
  // Esc cierra el <dialog> por sí solo: libera también la URL
  dialog.addEventListener('close', releasePdfPreview);
  // Clic fuera del contenido (en el fondo del diálogo) también cierra
  dialog.addEventListener('click', (e) => { if (e.target === dialog) closePdfPreview(); });
}

// ============================================================
// INICIALIZACIÓN
// ============================================================

// Carga los datos del juego al iniciar
loadGameData();
