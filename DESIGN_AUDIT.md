# Audit de design et d’ingénierie front-end — NexaLog AI

Date de l’audit : 10 décembre 2026  
Périmètre analysé : `index.html`, `assets/css/app.css` (1 260 lignes, 42 298 octets), `assets/js/*.js`, `assets/icons/nexa.svg`, `Logo logistique NexaShop au Maroc.png`, `tests/tests_automatises/navigateur.cjs` et captures « avant » dans [tests/preuves/avant/](tests/preuves/avant/).

Chaque constat énoncé dans le brief de refonte est confronté ci-dessous au code réellement présent dans le dépôt avant modification.

---

## 1. Scroll et navigation intrapage

| Constat du brief | Verdict | Preuve exacte dans le code (`fichier:ligne`) |
|---|---|---|
| Aucun mécanisme lié au scroll (`IntersectionObserver`, écouteur `scroll`, `animation-timeline`) | **Infirmé (partiellement traité depuis le brief initial)** | [assets/js/motion.js:121-168](assets/js/motion.js#L121-L168) implémente déjà un écouteur `scroll` (`scheduleScroll`), un `IntersectionObserver` de révélation (`prepare`) et `observeScene`. En revanche, **`animation-timeline: scroll()` et `view()` sont totalement absents** (`0` occurrence dans [assets/css/app.css](assets/css/app.css)). |
| `route()` appelle `window.scrollTo(0, 0)` animé via `scroll-behavior: smooth` après remplacement | **Nuancé** | [assets/css/app.css:68](assets/css/app.css#L68) déclare bien `html { scroll-behavior: smooth; }`, mais [assets/js/app.js:164](assets/js/app.js#L164) appelle `N.motion.toTop(true)` qui force `behavior: 'instant'` dans [assets/js/motion.js:138](assets/js/motion.js#L138). L’appel intervient toutefois **avant** `render(true)`, sans masque de transition de vue. |
| Aucun `scroll-margin-top` sous la barre collante | **Infirmé** | [assets/css/app.css:443-444](assets/css/app.css#L443-L444) définit `.section-target { scroll-margin-top: calc(var(--toolbar-height) + 74px); }`. Cependant, aucune restauration de position par écran n’existe en mémoire ni dans `sessionStorage`. |
| `#back-to-top` présent dans `index.html` sans CSS ni JS | **Infirmé (déjà implémenté depuis le brief initial)** | Stylé dans [assets/css/app.css:446-468](assets/css/app.css#L446-L468) et câblé dans [assets/js/motion.js:34-35](assets/js/motion.js#L34-L35) et [:160-167](assets/js/motion.js#L160-L167). Il lui manque toutefois le seuil `1,5` écran (`0,72` actuellement) et l’anneau de progression CSS `scroll()`. |
| Modification du hash par « Sur cette page » | **Vérifié (problème actif)** | [assets/js/motion.js:108](assets/js/motion.js#L108) écrit `href="#${page}/${target.id}"` et pollue le hash de routage (testé explicitement en T25). |
| Aucun indicateur de débordement sur tableaux/Kanban ni scroll-snap mobile | **Vérifié** | `.tablewrap` ([app.css:964](assets/css/app.css#L964)) et `.kanban` ([app.css:1051](assets/css/app.css#L1051), [:1250](assets/css/app.css#L1250)) n’ont ni `mask-image` sur bords débordants, ni `scroll-snap-type` mobile, ni ombre d’en-tête collant (`th` non collant dans `.data-table`). |

---

## 2. Cycle de rendu et thème

| Constat du brief | Verdict | Preuve exacte dans le code |
|---|---|---|
| `render()` reconstruit tout `<main>` par `innerHTML` à chaque navigation, thème et `commit()` | **Vérifié** | [assets/js/app.js:139-152](assets/js/app.js#L139-L152) appelle `N.clearCharts(); N.VIP?.clear3D(); pages[app.page]();` aussi bien pour `route()`, `#theme.onclick` ([app.js:112](assets/js/app.js#L112)) que `commit()` ([app.js:35](assets/js/app.js#L35)). Sur `Commandes`, une bascule de thème ou un `commit()` détruit l’état de recherche/pagination et remonte les canvas 3D. |
| Entrée de page (`vipStageIn`) sans opacité | **Nuancé** | `vipStageIn` a déjà été remplacé par `animate(heading, 8, 260)` dans [motion.js:20-26](assets/js/motion.js#L20-L26) qui anime `opacity: 0.55 -> 1` + `translateY(8px -> 0)` et observe chaque panneau hors écran (fondu-glissement systématique sur sections). |
| Flash clair au chargement sombre & `prefers-color-scheme` ignoré | **Vérifié** | [index.html:4-27](index.html#L4-L27) ne contient aucun script inline ; le thème n’est appliqué qu’après exécution des scripts `defer` dans `boot()` ([app.js:173-174](assets/js/app.js#L173-L174)) avec `prefsGet('theme') === 'dark' ? 'dark' : 'light'` sans jamais consulter `prefers-color-scheme`. |
| `prefers-reduced-motion: reduce` coupe tout d’un bloc via `!important` | **Vérifié** | [app.css:1254-1260](assets/css/app.css#L1254-L1260) applique `*, *::before, *::after, dialog::backdrop { scroll-behavior: auto !important; transition: none !important; animation: none !important; }` (`3 !important` au total). Aucun réglage utilisateur persistant dans le profil. |
| Chargement initial textuel « Initialisation… » | **Vérifié** | [index.html:34](index.html#L34) affiche `<p class="loading">Initialisation de la tour de contrôle NexaLog AI…</p>` sans coquille latérale/barre d’outils posée d’emblée. |
| CLS et conservation de scroll | **Mesuré avant** | Mesure Playwright sur le tableau de bord avant refonte : **`CLS = 0,037`** (> budget `0,02`), scroll avant/après thème = `420 px -> 420 px`, mais destruction/recalcul complet de `<main>` et perte de focus/état sur tableaux. |

---

## 3. Mouvement et survol

| Constat du brief | Verdict | Preuve exacte dans le code |
|---|---|---|
| Trois `@keyframes` seulement ; point « Mode local » en boucle infinie | **Vérifié** | Comptage scripté dans `app.css` : exactement 3 `@keyframes` (`pulseDot` [:241], `modalPop` [:1099], `backdropIn` [:1104]). `.status-dot` ([app.css:237](assets/css/app.css#L237)) pulse à l’infini dans la barre latérale, le hero et le Centre IA. |
| Inclinaison 3D des cartes et halo curseur `--mx`/`--my` | **Vérifié** | [vip3d.js:61-82](assets/js/vip3d.js#L61-L82) (`attachTilt`) applique `rotateX` / `rotateY` et met à jour `--mx`/`--my` sur `.kpi, .vip-tilt, .bento-card, .module-card`. [app.css:842-864](assets/css/app.css#L842-L864) dessine le halo radial au curseur. |
| `scrambleAll` | **Infirmé (absent)** | `0` occurrence de `scrambleAll` dans `assets/js/` et `assets/css/`. |
| Aucune garde `@media (hover: hover)` | **Vérifié** | `0` bloc `@media (hover: hover)` pour **29** règles `:hover` dans `app.css`. |
| Courbe `--spring` avec fort rebond sur boutons, liens et icônes | **Vérifié** | `--spring: cubic-bezier(0.34, 1.56, 0.64, 1)` ([app.css:33](assets/css/app.css#L33)) utilisée sur `.brand img`, `.nav-link`, `.icon-btn`, `.btn`, `.kpi`, `.dg-card`, `.site-row`, `.kan-card`, `#toast`. |

---

## 4. Interactions et composants

| Constat du brief | Verdict | Preuve exacte dans le code |
|---|---|---|
| Boutons sans état en cours (`aria-busy`) ni coche de confirmation | **Vérifié** | [app.js:31-38](app.js#L31-L38) pose uniquement un booléen `app.saving` sans modifier le bouton déclencheur ni afficher de coche SVG ni surligner la nouvelle ligne. |
| Toasts sans annulation ni empilement | **Vérifié** | `#toast` ([app.js:12](assets/js/app.js#L12), [app.css:1138-1156](assets/css/app.css#L1138-L1156)) est un conteneur unique `pointer-events: none` écrasé à chaque appel. |
| Modale `<dialog>` utilisée pour tout (y compris lecture seule) | **Vérifié** | `orderDetails`, `stockForm`, `deliveryDetails`, `returnDetails`, `storyDetails` et `an-review` passent tous par `N.modal(...)` ([workspace.js:145,169,189,221](assets/js/workspace.js#L145), [dossier.js:50](assets/js/dossier.js#L50), [lab.js:59](assets/js/lab.js#L59)). |
| Recherche `Ctrl K` sans flèches clavier ni groupes | **Vérifié** | [app.js:48-61](assets/js/app.js#L48-L61) produit une liste plate de boutons/liens sans gestion `ArrowUp`/`ArrowDown`/`Enter`, sans groupes explicites, sans surbrillance ni historique récent. Aucun raccourci `?`. |

---

## 5. Identité visuelle, typographie, 3D et mobile

| Constat du brief | Verdict | Preuve exacte dans le code et mesures |
|---|---|---|
| Police `Inter` système sans fontes locales | **Vérifié** | `Inter` apparaît 4 fois dans `app.css` (:8, :1022) et dans les canvas de `vip3d.js` / `webgl3d.js`. Dossier `assets/fonts/` inexistant. |
| Sur-abondance de dégradés et verre dépoli | **Vérifié** | `app.css` totalise **24 gradients** (`linear`/`radial`, dont 6 usages de `--ai-grad`) et **16 `backdrop-filter: blur(...)`**. |
| Cartes identiques, pastilles d’icônes teintées et sur-titres mono | **Vérifié** | `.panel` uniforme (`14 px` rayon, ombre `--shadow`), `.kpi-icon` sur chaque KPI et ligne entrepôt ([views.js:33](assets/js/views.js#L33), [workspace.js:35](assets/js/workspace.js#L35)), `.eyebrow` en capitales espacées (`0.14em` mono, [app.css:101-108](assets/css/app.css#L101-L108)). **92** occurrences de `·` et **2** flèches `→` dans `assets/js/*.js`. |
| Tailles de texte sous 12 px | **Vérifié (aggravé)** | Dans `app.css` : **16** occurrences `12px`, **4** `12.5px`, **3** `11.5px`, **11** `11px`, **2** `10.5px`, **5** `10px`, **2** `9.5px`, **1** `8.5px`. Mesure DOM sur le tableau de bord : **59 nœuds visibles** rendus à `< 12 px`. |
| Logo NexaShop non utilisé dans la coquille | **Vérifié** | Sidebar utilise [assets/icons/nexa.svg](assets/icons/nexa.svg) (carré dégradé + « N », 706 B). Le fichier [Logo logistique NexaShop au Maroc.png](Logo%20logistique%20NexaShop%20au%20Maroc.png) (`1 254 × 1 254`, **1 212 788 octets**) n’est chargé que dans la page `Accueil et besoin` ([dossier.js:23](assets/js/dossier.js#L23)). |
| Rail mobile de 40 px | **Infirmé (déjà passé à 0 px)** | Au point de rupture `@media (max-width: 700px)` ([app.css:1180](assets/css/app.css#L1180)), `--side: 0px` et le menu s’ouvre en tiroir latéral. Il manque toutefois la **barre de navigation basse** sous 900 px et les tableaux deviennent trop larges (voir [dashboard-mobile-clair.png](tests/preuves/avant/dashboard-mobile-clair.png)). |
| Poids excessif de la 3D globale et démarrage immédiat | **Vérifié** | `vip3d.js` (**1 725 lignes, 69 856 B**) et `webgl3d.js` (**1 418 lignes, 63 875 B**) soit **133 731 B** de 3D. `ensureGlobalBg3D()` démarre dès `boot()` ([app.js:175](assets/js/app.js#L175)) avec cubes et nœuds WebGL derrière tous les écrans, plus cubes isométriques dans le hero, l’architecture et le WMS. |
| Taille de `app.css` | **Nuancé** | `1 260 lignes` (`42 298 octets`) au lieu des `1 106` relevés lors du cadrage initial. |

---

## 6. Mesures de référence (« avant »)

- Tests métier Node (`tests/tests_automatises/metier.cjs`) : **13 / 13 réussis** (`4,95 s`).
- Tests navigateur Chrome (`tests/tests_automatises/navigateur.cjs`) : **réussis** (`0` requête HTTP(S), `0` erreur console).
- Médiane FPS défilement Tableau de bord (CPU × 4) : **`59,9 i/s`**.
- `CLS` cumulé au chargement + bascule thème : **`0,037`** (supérieur à la limite de `0,02`).
- Captures archivées dans [tests/preuves/avant/](tests/preuves/avant/) (`dashboard-desktop-clair.png`, `dashboard-desktop-sombre.png`, `dashboard-mobile-clair.png`, `commandes-desktop-clair.png`, `intelligence-desktop-clair.png`, `dossier-besoin-desktop-clair.png`).
