# MOTION-NOTES — Couche d'animation et fluidité `MOTION-PRO`

Branche Git : `motion-pro`  
Périmètre : application hors ligne `NexaLog AI` (`file://`), zéro dépendance externe, zéro modification de contenu, d'ID ou de logique métier.

---

## 1. Ce qui a été ajouté et où

Tous les ajouts sont encadrés par `/* ===== MOTION-PRO : début ===== */` … `/* ===== MOTION-PRO : fin ===== */` (ou `// ===== MOTION-PRO : début =====` … `// ===== MOTION-PRO : fin =====` en JavaScript) :

1. **[assets/css/motion.css](assets/css/motion.css)** (`@layer motion`)
   - **Jetons CSS dédiés** : `--motion-ease: cubic-bezier(0.22, 1, 0.36, 1)`, `--motion-dur-fast: 450ms`, `--motion-dur-base: 580ms`, `--motion-dur-slow: 760ms`, `--motion-scroll-pad`.
   - **Scroll natif & stabilité verticale (CLS = 0)** : `scroll-behavior: smooth` (désactivé lors des retours en haut instantanés via `html[data-scroll-instant="true"]` et en mouvement réduit), `scroll-padding-top`, `min-height: 100dvh`, `overscroll-behavior: contain` sur `.kanban`, `.lane`, `.section-toc-rail`, `.doc-side-toc-links`, `.doc pre`, `.switch`.
   - **Correction du saut de hauteur de `#toolbar`** : suppression du changement de hauteur `64px → 52px` au défilement (`CLS` réduit de `0,9512` à `0,0002`), remplacé par ombre et filet bas sans recalcul de mise en page ; `aspect-ratio` explicite sur `.doc-intro-logo` (`132 / 58`) et `.report-capture` (`1280 / 672`) ; `min-height` sur `.boot-stage`.
   - **Transitions discrètes sur `hidden`** : apparition/disparition fluide de `#back-to-top`, `#sticky-kpi-band` et `.nav-backdrop` via `display allow-discrete` et `@starting-style`.
   - **Révélations typées au scroll** : animations `transform`/`opacity` uniquement (`mpRevealHeading`, `mpRevealCopy`, `mpRevealCard`, `mpRevealMedia`, `mpRevealRow`, `mpRevealLeft`, `mpRevealRight`, `mpSettleTransform`), décalage `--i` plafonné à 8 éléments (`~595 ms` max), barres `.inline-bar i` animées par `scaleX` (jamais `width`).
   - **Navigation, micro-interactions & profondeur** : curseur `.switch-thumb` et indicateur `.doc-toc-marker` animés strictement par `transform`, fondu des libellés de sidebar repliée, micro-interactions survol/appui/focus (`pointer: fine`), parallaxe subtile sur `.ambient-grid-3d`.
   - **Accessibilité** : respect strict de `@media (prefers-reduced-motion: reduce)` et `:root[data-reduce-motion="true"]` (aucun déplacement, contenu visible immédiatement, `0` animation active dans `#main`).

2. **[assets/js/motion.js](assets/js/motion.js)**
   - **Interrupteur maître** : `proEnabled()` vérifiant `html[data-motion-pro="off"]`, et `Nexa.motion.setMotionPro(boolean)`.
   - **Orchestration centrale** : un seul `IntersectionObserver` (`threshold: 0.12`, `rootMargin: '0px 0px -32px 0px'`) + un `MutationObserver` sur `#main` coalescé par `requestAnimationFrame` (ignorant les mutations internes de chiffres `.board-digits` / `.ruled-val`), avec lecture/écriture DOM strictement séparée pour éviter tout reflow forcé.
   - **Accessibilité & garde-fous** : révélation immédiate sur `focusin`, balayage des éléments visibles après scroll/timeout de sécurité, nettoyage systématique de `will-change` (`.mp-will-animate`), enchaînement propre de fin de `html.shell-boot` (`160 ms`), débit de `saveScroll()` lissé par debounce (écriture `sessionStorage` hors boucle rAF et vidage sur `pagehide`), `data-mp-no-row-reveal` pour ne pas interférer avec le tri FLIP (`flipRows()`).
   - **Compteurs KPI français (`animateRuledCounter`)** : comptage `0 → valeur` sur `.ruled-val` uniquement si le format français est vérifié caractère par caractère (`fmt(target) === raw`), hors zones `aria-live`, et restauration exacte du texte d'origine en fin d'animation.
   - **Parallaxe `.ambient-grid-3d` & indicateur `.doc-toc-marker`** : mise à jour dans `rAF` passif sur `pointer: fine` uniquement, et lecture/écriture séparée dans `setActiveTarget()`.

3. **[assets/js/app.js](assets/js/app.js)**
   - Annulation propre des animations en cours (`N.motion.cancelRunningAnimations()`) lors des navigations rapides (avec View Transitions ou repli `#main > *` en ~380 ms nettoyant `opacity`/`transform`/`willChange`), et ajustement de `.theme-fallback` à `210 ms`.

4. **[assets/js/webgl3d.js](assets/js/webgl3d.js)**
   - Mise en cache des dimensions (`ResizeObserver`), du contexte HUD 2D et des couleurs de thème (`MutationObserver`) hors de la boucle 60 ips `drawFrame()` (zéro `getBoundingClientRect()` ni `getComputedStyle()` à chaque image WebGL, sans changement visuel).

*Aucun attribut `data-motion` n'a dû être ajouté dans les templates HTML/JS (`workspace.js`, `lab.js`, `dossier.js`, `views.js`, `data.js`, `generator.js` intacts).*

---

## 2. Comment désactiver la couche `MOTION-PRO`

- **Via attribut HTML (CSS + JS instantanément)** :
  - Ajouter `data-motion-pro="off"` sur la balise `<html>` (`index.html`), ou en console :
    ```js
    document.documentElement.dataset.motionPro = 'off';
    // ou via l'API :
    Nexa.motion.setMotionPro(false);
    ```
- **Via préférence de mouvement réduit** :
  - Réglage OS (`prefers-reduced-motion: reduce`), profil applicatif (`localStorage.setItem('nexalog-reduce-motion', 'true')`), ou `Nexa.motion.setReducedPref(true)`.
- **Retour complet par Git** :
  - Tous les travaux sont isolés sur la branche git **`motion-pro`** (la branche `master` reste au point de départ avant modifications).

---

## 3. Preuves et contrôles exécutés

- **Contenu intouchable** : comparaison automatisée d'`innerText` sur les **17 écrans** avant/après → **`0` différence** (`TEXT_DIFFS: 0 []`).
- **Tests du dépôt** : `nebula.cjs`, `navigateur.cjs`, `depot-motion.cjs`, `depot.cjs`, `agile.cjs`, `logistics.cjs` (3/3), `metier.cjs` (13/13) → **tous passants sans erreur**.
- **Tests de robustesse & accessibilité `verify_motion_pro.cjs`** : navigation rapide en rafale (13 clics/45 ms), ouvertures/fermetures répétées de dialogues, repli sidebar, focus clavier sur élément hors écran, `data-motion-pro="off"`, `reducedMotion: 'reduce'` (`0` animation sur `#main`), `1440px` / `820px` / `390px` (0 débordement horizontal), 0 erreur console.
- **Performance & CLS** (Chrome hors ligne, garde `navigator.webdriver` testée via `addInitScript` sans modifier `index.html`) :
  - **CLS global sur le parcours des 17 écrans** : **`0,9512` (avant) → `0,0002` (après)**.
  - **CLS sous CPU ralenti ×4** : **`0,0721` (avant) → `0,0001` (après)**.
  - **Comparatif A/B CPU ralenti ×4 sur défilement** : temps médian sur `dashboard` réduit de **`166,6 ms` (MOTION-PRO off) à `33,4 ms` (MOTION-PRO on)**, et sur `kpi` de **`66,6 ms` à `33,4 ms`**.
  - Les tâches longues (> 50 ms) restantes lors des tests CPU ×4 correspondent aux calculs métier initiaux / peinture paresseuse `.heavy-section` lors des changements d'écran, et non à la couche d'animation.
