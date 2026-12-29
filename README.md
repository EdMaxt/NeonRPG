# Neon Odyssey Character Sheet Generator

> **NeonRPG** — Aplicación web que genera hojas de personaje en PDF para **Neon Odyssey**, variante de D&D (playtest **v0.2.0**).

> [![Status](https://img.shields.io/badge/status-Development%20activa-orange)]()
> [![Version](https://img.shields.io/badge/version-v0.2.0-blue)]()

<h2 id="quick-nav">📋 Quick Nav</h2>

| Sección | Descripción |
|---------|-------------|
| 🎯 Objetivo | Objetivos del proyecto |
| 📜 Derechos IP | Derechos de autor y marco legal |
| ⚠️ Aviso Legal | Advertencias legales |
| 🏗️ Stack | Tecnologías utilizadas |
| 🚀 GitHub Pages | Guía de despliegue |

<p align="center">
  <img src="static/assets/Neon Rain in the Cyberpunk City.png" alt="Neon Odyssey Background" width="100%" style="margin-bottom:12px;">
  <h1 align="center">Neon Odyssey Character Sheet Generator</h1>
  <p align="center">
    <sub><strong>NeonRPG</strong> — Aplicación web que genera hojas de personaje en PDF para <strong>Neon Odyssey</strong>, variante de D&D (playtest <strong>v0.2.0</strong>).</sub><br>
    <sub>Hospedada en <a href="https://EdMaxt.github.io/NeonRPG/">EdMaxt.github.io/NeonRPG</a></sub>
  </p>



App que toma los datos ingresados en un formulario web y los escribe directamente en los campos de un PDF template, generando una hoja de personaje lista para imprimir o usar digitalmente.

**Neon Odyssey** es una variante de D&D con un estilo visual cyberpunk/neon. La app permite crear personajes con:

- Clases, subclases, especies, homeworlds (con sus *aspects*) y **backgrounds**
- Competencias (idiomas, armas, herramientas, armadura) y Origin feats filtrados por homeworld
- Salvaciones, habilidades y skills con **Expertise**
- Cálculo automático de modificadores, iniciativa, Proficiency Bonus, HP, Hit Dice, AC, Passive Perception y valores de conjuros
- Generación del PDF **en el navegador** sobre la hoja oficial rellenable v0.2, editable o aplanado

## 🎯 Objetivo

Asumir un personaje de **Neon Odyssey** y generar una hoja de personaje en PDF, con un enfoque en:
- Usabilidad (formulario intuitivo, cálculos automáticos)
- Accesibilidad (4 temas visuales, diseño responsive)
- Funcionalidad (PDF editable y versión aplanada para imprimir)
- Mantenibilidad (documentación clara, tests, estructura modular)

## 📜 Derechos de Propiedad Intelectual

### 🛡 Dungeons & Dragons (D&D)
> © **Wizards of the Coast LLC**. All Rights Reserved.

- **Marco legal:** La campaña base de D&D 5e está protegida bajo el **OGL (Open Gaming License)** de Wizards of the Coast.
- **Qué está protegido:**
  - Personajes, clases, razas, armas, habilidades, hechizos, criaturas, magias, etc.
  - El nombre "Dungeons & Dragons", "D&D", "Wizards of the Coast", el dragón ampersand, y todos los demás nombres de productos.
- **Exenciones aplicables:**
  - El **OGL permite** el uso interno y comercial no masivo de la mecánica de juego (lo que constituye "sistema de juego funcional").
  - **No está permitido** usar los logotipos de Wizards of the Coast, indicar alianzas, ni vender versiones modificadas que puedan confundirse con la original.
- **Ley aplicable:** © 2024 Wizards of the Coast LLC. Todos los derechos reservados. Los personajes y sus apariencias distintivas son propiedad de Wizards of the Coast.

### 🌙 Neon Odyssey (Avantris Entertainment)
> © **Avantris Entertainment / Legends of Avantris**. All Rights Reserved.

- **Marco legal:** Neon Odyssey es un universo creativo (Space Opera) desarrollado por **Avantris Entertainment (Legends of Avantris)**.
- **Qué está protegido:**
  - Personajes, criaturas, mundos, antecedentes, escenas, arte, diseños, audio, música, texto escrito, contenido mediático, y otros materiales.
  - Los logotipos/trademarks: "Avantris", "Avantris LLC", "Legends of Avantris", "Neon Odyssey", "The Crooked Moon".
- **Guía de contenido para fans (resumen):**
  - El contenido **no comercial** creado por fans está permitido para su visualización dentro de la comunidad.
  - **No se permite** vender material que contenga IP de Avantris como parte de un negocio a gran escala sin permiso.
  - No se pueden usar los logotipos/trademarks de Avantris (incluyendo "Neon Odyssey") en productos similares a los de Avantris.
- **Nota legal:** El uso de la IP de Avantris es **a tu propio riesgo**. Avantris conserva el derecho de detener o restringir el uso de su IP en cualquier momento.

---

## ⚠️ Aviso Legal

> **ADVERTENCIA DE USO DE IP**  
> Este proyecto es **no oficial** y se basa en el marco del **OGL de D&D 5e** y en los **derechos de autor de Avantris Entertainment (Neon Odyssey)**.
>
> - El uso de la IP de Avantris es **a tu propio riesgo**.
> - No vendas versiones modificadas ni indices alianzas con Wizards of the Coast o Avantris.
> - Si eres dueño de los derechos de los materiales aquí mencionados, por favor contacta al autor.
> - Este proyecto es **sin fines de lucro** y es un trabajo independiente.

---

## 📚 Fuentes de referencia

| Fuente | URL |
|--------|-----|
| Wizards of the Coast | https://www.wizards.com/ |
| D&D Licensing | https://www.dungeonsanddragons.com/licensing/ |
| Avantris Entertainment (fan content guidelines) | https://avantris.com/en-gb/pages/fan-content-guidelines |
| GitHub DMCA - Wizards of the Coast | https://github.com/github/dmca/blob/master/2024/08/2024-08-07-wizards-of-the-coast.md |

## 🏗️ Stack

| Capacidad | Tecnología |
|-----------|------------|
| Hosting | GitHub Pages (rama `pages`), sin servidor |
| Lógica | JavaScript vanilla (`static/app.js`) |
| PDF | [pdf-lib](https://pdf-lib.js.org/) 1.17.1 desde cdnjs: rellena los campos AcroForm en el navegador |
| Datos | `game_data.json` + `neon_odyssey_core_traits.json`, extraídos de los libros del playtest v0.2.0 |
| Persistencia | `localStorage` (borrador, tema) + exportar/importar JSON |
| Tests | `node:test` + jsdom + pdf-lib (`npm test`) |
| Estilo | HTML + CSS vanilla, 4 temas visuales inspirados en el arte de los libros |

> La primera versión (Flask + pypdf, playtest v0.1.1, con tests de pytest) sigue en la rama `main` como legado y no recibe los cambios de v0.2.

## 🆕 Novedades v0.2.0

- **Hoja oficial v0.2** (4 páginas) con un mapeo explícito formulario → PDF. Ahora llegan bien las seis habilidades, salvaciones, skills, Proficiency Bonus y Passive Perception.
- **Datos v0.2**: core traits de las 13 clases, armas (con Blast Pistol), *aspects* de los mundos, 43 Origin feats y herramientas.
- **Backgrounds** (24): marcan las skills, el feat y la herramienta fijos. Al elegir el equipo inicial (A o B), los objetos se añaden a Equipment y el dinero a Credits.
- **Equipo inicial de la clase**: selector *Class Equipment* con las opciones del libro (A/B, o A–D en Soldier). Igual que el del background: objetos a Equipment, dinero a Credits, y se deshace al cambiar de opción o de clase.
- **Herramienta del background**: selector *Background Tool* cuando el background deja elegir ("Bypass Tools or Infiltrator's Kit", "one kind of Crafter's Tools"…). La herramienta elegida se marca en Tool Proficiencies y sustituye a "(same as above)" en el equipo A. Si la herramienta es fija o solo hay una posible, se marca sola y el selector no aparece.
- **Expertise**, munición por ataque (**Ammo**) y **Credits**.
- **Correcciones**: HP Max, AC según el tipo de armadura, auto-marcado de competencias por clase y exportar/importar JSON sin pérdidas.

## 📁 Estructura del repositorio (rama `pages`)

```
NeonCharacterSheet/
├── index.html                     # Formulario (punto de entrada)
├── preview.html                   # Página auxiliar con la plantilla en blanco
├── template.pdf                   # Hoja oficial rellenable v0.2 (la que usa la app)
├── game_data.json                 # Datos del juego v0.2.0
├── neon_odyssey_core_traits.json  # Core traits por clase v0.2.0
├── package.json                   # pdf-lib y jsdom (solo para los tests)
├── tests/                         # Tests de la app en jsdom (npm test)
├── README.md · CODE_REVIEW.md · THEMES_PROMPTS.md
└── static/
    ├── app.js                     # Cálculos, auto-marcado, generación del PDF, JSON
    ├── style.css                  # Estilo cyberpunk + 4 temas
    ├── template.pdf               # Copia de la hoja v0.2
    └── assets/                    # 4 imágenes de fondo
```

## 🚀 Despliegue en GitHub Pages

1. Sube los cambios a la rama `pages`: `git push origin pages`
2. En GitHub: **Settings → Pages → Deploy from a branch** → `pages` / `(root)`
3. La app queda en https://EdMaxt.github.io/NeonRPG/

> Si cambias los JSON o la plantilla, sube `CONFIG.dataVersion` en `static/app.js` y el `?v=` de `index.html` para que los navegadores no usen la versión en caché.

## 💻 Desarrollo local

La app necesita un servidor estático, porque abrir `index.html` como archivo bloquea los `fetch`:

```bash
python -m http.server 8000 --directory NeonCharacterSheet
```

Luego abre http://localhost:8000.

### 🧪 Tests

```bash
npm install   # una vez: instala jsdom y pdf-lib
npm test
```

Los tests cargan `index.html` y `static/app.js` en [jsdom](https://github.com/jsdom/jsdom) tal como los sirve Pages, generan el PDF con la función real de la app y lo leen de vuelta con pdf-lib. Cubren:

- **Cálculos**: PB, modificadores, HP (nivel 1: dado máximo + CON; después, mitad del dado + 1 + CON por nivel, como en D&D 2024), AC por armadura y escudo, salvaciones, conjuros y Passive Perception.
- **Personajes completos**: los 6 pregens oficiales del VIP Playtest (Ko, Ophelia, Pixel, Pyke, Rett y Ziggy, nivel 3) se crean en la app y se comparan con su hoja oficial: salvaciones marcadas por la clase, HP, salvaciones, las 20 skills en el PDF, Passive Perception, AC e iniciativa. Las diferencias conocidas (rasgos de clase que la app no aplica y erratas de las hojas) están documentadas una a una en `tests/fixtures/pregens-v01.js`.
- **Mapeo al PDF**: cada dato en su campo de la plantilla v0.2, y que ningún campo apunte a uno inexistente.
- **Equipo inicial de la clase**: opciones por clase, formato del libro ("and $600", "choose X or Y"), deshacer al cambiar, convivencia con el equipo del background, persistencia e importación JSON sin duplicar.
- **Herramienta del background**: opciones sacadas del texto del libro, marcar y desmarcar al cambiar, herramienta en el equipo A, persistencia e importación.
- **Backgrounds**: auto-marcado, equipo A/B (objetos a Equipment, dinero a Credits), deshacer al cambiar y persistencia tras recargar.
- **Features & Traits**: reparto entre las páginas 1 y 4, comprobado con el maquetado de pdf-lib.
- **Vista previa del PDF**: se abre al generar, descarga con el nombre correcto, libera la URL al cerrar y se adapta a navegadores sin visor.
- **Exportar/importar JSON** sin pérdidas, **PDF aplanado** y coherencia de los datos v0.2.
- Que la pdf-lib de los tests sea la misma versión que `index.html` carga del CDN.

`tests/helpers/load-app.js` es el arnés: sirve los JSON y la plantilla desde disco y captura el PDF en lugar de descargarlo.

## 📋 Modo de uso

1. Abre la URL de GitHub Pages
2. Rellena el formulario: clase, especie, homeworld, background, habilidades, ataques, conjuros…
3. Los cálculos automáticos se actualizan en tiempo real; se pueden desactivar con el interruptor del encabezado
4. Pulsa **Generar PDF**: se abre una **vista previa** de la hoja rellenada; desde ahí pulsa **Descargar** (o *Abrir en pestaña nueva*). Marca *aplanado* antes si la quieres no editable. En navegadores sin visor de PDF integrado (p. ej. Chrome en Android) la vista previa ofrece directamente descargar o abrir
5. Usa **Exportar JSON** para guardar el personaje e **Importar JSON** para recuperarlo. El borrador también se guarda solo en el navegador

---

## 📜 Derechos de Propiedad Intelectual — Resumen

> **Wizards of the Coast LLC**  
> © 2024. Todos los derechos reservados.  
> "Dungeons & Dragons", "D&D", y el símbolo del dragón son propiedad de Wizards of the Coast LLC.

> **Avantris Entertainment / Legends of Avantris**  
> © 2024. Todos los derechos reservados.  
> "Neon Odyssey", "Avantris", "Legends of Avantris" y "The Crooked Moon" son propiedad de Avantris Entertainment.

> **Aviso importante:**  
> Este proyecto es **no oficial** y **sin fines de lucro**. Es un trabajo independiente que utiliza el **OGL de D&D 5e** y los materiales de **Avantris Entertainment** únicamente a efectos de fan content y educación.  
> El uso de la IP de Avantris es **a tu propio riesgo**. Avantris conserva el derecho de detener o restringir el uso de su IP en cualquier tiempo.  
> Si eres dueño de los derechos de los materiales aquí mencionados, por favor contacta al autor para solicitar la remoción o licencia.

---

*Neon Odyssey Character Sheet Generator v0.2.0 — Hecho con ❤️ por Ed (Zelda).*
