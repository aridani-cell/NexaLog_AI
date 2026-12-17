# NexaLog AI · Nebula Enterprise 2.0

Livraison locale du 12 décembre 2026. Ouvrir [index.html](index.html) dans Chrome avec les dossiers voisins en place. Le site utilise les bibliothèques, logos, polices et cartes du projet. Aucun serveur, téléchargement de dépendance ou compte en ligne requis.

## Démonstration

1. Sur Tableau de bord, afficher janvier 2025 et Casablanca puis appliquer. Les commandes, la ponctualité, les ruptures et le coût changent ensemble. Rétablir les dates vides et tous les entrepôts.
2. Ouvrir Nouvelle commande, comparer les sites puis confirmer sur un profil de démonstration. Depuis Commandes, préparer, expédier et enregistrer la livraison. Ctrl K retrouve une référence produit ou commande.
3. Ouvrir Stocks puis Transport et le Centre IA. Vérifier une alerte avant de la journaliser. Depuis Données & exports, sauvegarder la simulation JSON et exporter Excel.
4. Parcourir le dossier universitaire. Le profil donne accès à la réduction du mouvement. Le choix clair ou sombre est mémorisé dans le navigateur.

## État de départ et choix

Le dossier Git contenait des modifications locales, dont une architecture déjà découpée, des scripts 3D et des livrables. Ils ont été conservés. Les cinq feuilles CSS et les seize scripts différés initiaux gardent leur ordre. Deux scripts supplémentaires, logistics.js et depot.js, animent l’entrepôt. Le HTML réel initialisait le thème selon le système et ne contenait ni le style Nebula ni le contrôleur décrit dans la documentation technique. La variante index(3).html n’a pas été trouvée. Le fichier index.html des téléchargements comporte les mêmes dépendances et une surcharge nx-transitions différente. Il n’a pas remplacé le point d’entrée.

La capture jointe en cours de travail a guidé les proportions, couleurs et graphiques. Les logos locaux NexaShop ont été conservés. La mention de télémétrie de la capture serait trompeuse pour une simulation. Le projet garde les mentions de données fictives et le rôle réellement choisi. Les quatre liens internes restent un sommaire avec défilement et indication de section active, car les quatre sections coexistent dans la page.

### Référence sur profil neuf, tous les entrepôts

| Mesure | Capture fournie | Avant | Après |
|---|---:|---:|---:|
| Début de période | 03/12/2024 | 01/12/2024 | 01/12/2024 |
| Fin | 30/11/2026 | 30/11/2026 | 30/11/2026 |
| Commandes | 5 000 | 5 000 | 5 000 |
| Livrées | 4 801 | 4 809 | 4 809 |
| À temps, objectif ≥ 97 % | 79,1 % | 78,8 % | 78,8 % |
| Rupture, objectif ≤ 3 % | 11,3 % | 11 % | 11 % |
| Coût, objectif ≤ 35 MAD | 45,57 MAD | 45,6 MAD | 45,6 MAD |

La capture montre une période différente. Sa graine et son état enregistré sont inconnus. Les écarts ne peuvent pas être attribués à la seule date. Les chiffres affichés proviennent de Nexa.measure et du formatage existant, avec des écarts de −18,2 points, +8 points et +10,6 MAD. Les mini-courbes reprennent les mois du graphique, avec une échelle propre à chaque indicateur. Elles disparaissent quand moins de deux valeurs sont exploitables. Le repère de la jauge indique 97 % sur une échelle de 0 à 100 %.

## Fichiers et comportements

| Fichier | Intervention |
|---|---|
| index.html | Initialisation sombre par défaut, préférence explicite prioritaire, repli en stockage bloqué, couleur du navigateur. |
| assets/css/tokens.css | Palette, alias, rayons, typographie et dimensions. Polices locales Public Sans et Archivo conservées. |
| assets/css/base.css | Fond atmosphérique, focus et marges des ancres. |
| assets/css/components.css | Barre latérale et barre d’outils, états actifs, boutons, fenêtres, tables, notifications et sommaire. Repli limité au bureau. |
| assets/css/screens.css | Grille des indicateurs selon la largeur utile, filtres, styles des courbes, de la jauge et des états vides. |
| assets/css/motion.css | Dérive de 18 s, cascade, reflet et entrées. Conservation des transitions de vues, volets numériques, tracés SVG, dialogues et tiroirs. |
| assets/js/motion.js | Contrôleur d’inclinaison limité aux KPI, événements annulables, observateurs de visibilité et de taille, seuil du retour en haut, arrêt des compteurs interrompus. |
| assets/js/app.js | Route initiale explicite, ancre après montage, activation du compteur initial, recherche produit, priorité des notifications et couleur du thème. |
| assets/js/workspace.js | Courbes et jauge, noms accessibles mis à jour, état sans données, scan et filtrage produit. Conservation des raccourcis KPI, calculs et bascules de séries. |
| assets/js/views.js | Couleur corail dans le registre Chart.js, valeurs textuelles, point unique visible, tableaux défilables au clavier. Destruction et réutilisation des graphiques conservées. |
| assets/js/webgl3d.js et assets/js/vip3d.js | Éclairage, arcs, marqueurs, carte locale, redimensionnement et repli Canvas 2D explicite. Caméra, rotation, sélection, modes globe et Maroc, plafonnement du ratio de pixels à 2 et suspension hors écran conservés. |
| tests/tests_automatises/navigateur.cjs | Vérification des deux thèmes, relecture XLSX et rapprochement CSV. |
| tests/tests_automatises/nebula.cjs | Parcours complémentaire, dimensions, filtres, cycle de vie, essais sans stockage local, modes de mouvement, captures après. |

Les données géographiques restent dans geo.js. Les écrans de lab.js et dossier.js héritent des composants communs. Les modules generator.js, operations.js, intelligence.js, data.js et project.js, les bibliothèques, documents, classeurs, présentation et fichiers Power BI sont inchangés par cette intervention. L’archive ZIP préexistante n’a pas été reconstruite.

## Matrice des routes et de la persistance

La simulation utilise IndexedDB nexalog-ai-1, magasin app. Les clés nexalog-theme, nexalog-collapsed et nexalog-reduce-motion conservent les préférences. La session mémorise nexalog-intro-played et nexalog-scroll par route. Les filtres du tableau de bord restent en mémoire.

| Routes | Action et résultat attendu | Source et interaction conservée | Contrôle |
|---|---|---|---|
| dashboard | Période, site, volumes, ponctualité, accès aux quatre sections et détails | Commandes, lignes, livraisons, inventaires, prévisions, volets et globe | A03, A04, A10–A15 |
| commandes | Comparer, confirmer, préparer et expédier | Commandes, réservations, tiroir de détail | A05 |
| stocks | Scanner, trier, passer aux mouvements | Stocks, produits, registre et tri animé | A06, A09 |
| transport, retours | Suivi, livraison, contrôle et réintégration | Livraisons, retours, carte et formulaires | A05, A06 |
| intelligence | Prévision, optimisation et revue | Historique, scores, inventaires et alertes | A06 |
| exports | Valider, exporter, restaurer | État local, Excel, CSV et JSON | A07 |
| besoin, agile, fonctionnel, ia-projet, technique | Ouvrir les chapitres, déplacer US01 et cibler une règle | Contenus projet, suivi Agile, sommaire et transitions | A02, A17 |
| architecture, donnees, demo, kpi, bilan | Ouvrir chaque chapitre | Schémas, données, démonstration et liens de livrables | A02, A17 |

## Vérifications

Exécution depuis la racine avec Node et Playwright déjà installés. Les scénarios navigateur utilisent Chrome sans interface, des profils temporaires et des données isolées. NEXALOG_RUNTIME peut désigner le répertoire node_modules contenant Playwright. NEXALOG_CHROME peut désigner le navigateur. Le test navigateur réinitialise uniquement sa propre simulation de test.

```powershell
node --test tests/tests_automatises/metier.cjs
node tests/tests_automatises/navigateur.cjs
node tests/tests_automatises/nebula.cjs
```

| ID | Résultat | Méthode et observation |
|---|---|---|
| A01 | PASS | Ouverture file:// hors connexion, Chart.js et persistance actifs. Aucune requête HTTP externe dans le parcours principal. |
| A02 | PASS | 17 routes par le menu, puis deux séries de 17 changements à 360 et 1 280 px. Sommaire du tableau de bord et ancre fonctionnel/regles-de-gestion testés. |
| A03 | PASS | Lecture du DOM et captures sur le jeu initial, valeurs identiques dans le tableau ci-dessus. |
| A04 | PASS | Dates inversées refusées, janvier 2030 vide, janvier 2025 Casablanca donne 76 commandes, 84,9 %, 9 % et 45,71 MAD. Retour au total initial. |
| A05 | PASS | Création, confirmation, rechargement, préparation, expédition, durée saisie de 100 h et livraison marquée hors délai. |
| A06 | PASS | 13 tests Node réussis, dont contrôle des retours. Chrome vérifie le scan, le tri, les mouvements, l’optimiseur et la revue d’anomalie. |
| A07 | PASS | Chrome a téléchargé le XLSX. Relecture de Fact_Commandes, 5 001 identifiants distincts et référence créée vérifiée. En-tête et lignes CSV rapprochés du classeur. JSON restauré après réinitialisation. Les téléchargements annulés dans le bac à sable ont réussi hors de celui-ci sur profil temporaire. |
| A08 | PASS | Profil neuf sombre, changement clair puis rechargement, retour sombre. Comparaison visuelle des graphiques. Ouverture avec localStorage bloqué. |
| A09 | PASS | Repli, Ctrl K, accès à SKU-001, recherche commande, notifications, fermeture du menu mobile par Échap et retour du focus. |
| A10 | PASS | Compteur initial avec valeur finale exacte, globe conservé au changement de série, bouton retour en haut. |
| A11 | PASS | Profil de test avec webdriver masqué uniquement dans le test. Détection de nebulaDrift, card-enter, section-enter, matrice 3D et coordonnée du reflet au survol. |
| A12 | PASS | Préférence applicative puis système simulée. Dérive arrêtée, chapitre accessible sans animation. |
| A13 | PASS | Après 34 changements de route, aucune instance Chart.js associée à un canvas détaché. Une instance après 20 filtrages successifs. |
| A14 | PASS | WebGL disponible, changements de vue et de taille, événement de perte simulé, deuxième profil avec WebGL bloqué et vue Maroc accessible en secours. |
| A15 | PASS | Aucun débordement global détecté. Une colonne à 360 et 390 px, deux à 768 et 1 024, quatre à 1 280, 1 440, 1 536 et 1 920. |
| A16 | PASS | Contrôles ciblés du clavier, focus, Échap, ancre, contrastes et écran tactile simulé. Voir limites ci-dessous. |
| A17 | PASS | Dix titres du dossier vérifiés, changement Kanban enregistré, contenus sources préservés. |
| A18 | PASS | Aucune erreur applicative ou console relevée au terme des parcours Chrome. Mesures indicatives ci-dessous. |

### Mesures et limites

- Deux exécutions ont donné 50 ms et 73,3 ms de durée synchrone médiane pour 20 applications de filtres, hors peinture. L’intervalle médian de 30 rappels requestAnimationFrame était de 17 ms sur le tableau de bord. Ces mesures ne garantissent pas une fréquence d’affichage sur un autre poste.
- Contrastes calculés à partir des couleurs de texte et de points de fond des captures 1 440 px. Titre sombre 14,12 et clair 13,73 pour 1. Texte secondaire 9,49 et 7,81. Bouton principal 5,62 au point mesuré. Statuts des quatre KPI entre 5,22 et 8,41. Ce sondage ne constitue pas un audit WCAG exhaustif.
- NON TESTÉ directement avec un lecteur d’écran, le zoom natif à 200 %, un appareil tactile physique, un GPU réellement défaillant ou Edge. Le test tactile simule 720 × 480 pixels CSS avec un ratio de 2. Edge n’a pas pu démarrer en environnement restreint. Pas de profilage mémoire complet ni de contrôle exhaustif de chaque ancre, fichier bureautique ou combinaison de filtres.
- Les tests ont révélé un hash initial vide, un retour en haut inaccessible sur certaines hauteurs et un filtre de scan perdu au rafraîchissement du registre. Corrections intégrées et parcours rejoués. Les fichiers de travail préexistants n’ont pas été réinitialisés.

## Simulation du dépôt NexaShop

[Vidéo de 45 secondes](tests/preuves/depot/simulation.mp4) · [Ancien convoi](tests/preuves/depot/convoi.mp4) · [Capture du diagnostic](tests/preuves/depot/diagnostic.png)

### Ce qui change

La vidéo de référence montrait quatre silhouettes animées avec le même profil exponentiel, puis un chariot qui traversait tout le site. Chaque véhicule a maintenant sa vitesse, son accélération, sa destination et son état. La circulation continue pendant la manutention. Les deux Transit et les deux porteurs restent dans la première séquence. La seconde d’intervalle devient un minimum, avec priorité à l’espace libre. Une réception peut faire passer un porteur en premier.

Dans la vidéo, le premier porteur s’arrête à gauche de la zone de transfert. Le suivant attend à droite pour laisser la porte dégagée. Vers 23 à 31 secondes, le chariot engage les fourches, lève la palette, la transporte à faible hauteur puis la dépose. Il repart en marche arrière. Au transfert suivant, il rapporte la palette dans l’autre sens. Le chargement à l’intérieur de la caisse reste hors champ.

### Fichiers et réglages

- [index.html](index.html) charge [logistics.js](assets/js/logistics.js) avant [depot.js](assets/js/depot.js). Aucune nouvelle dépendance. Le globe WebGL et les autres écrans conservent leur architecture.
- Le bloc config de logistics.js centralise les unités en mètres et en secondes. Le calcul avance au pas de 1/60 s, avec interpolation des positions. La vitesse maximale de référence vaut 19,6 km/h pour le fourgon et 14,6 km/h pour le porteur. La poussée divisée par la masse donne respectivement 1,36 et 0,60 m/s². Le freinage tient compte du véhicule précédent et de la distance disponible. La rotation des roues dépend de la distance parcourue et du rayon.
- Le repère de la photographie mesure 1 983 × 793 pixels. L’horizon estimé est à 448 px et le point de fuite de la voie se trouve vers x = −1 152 px, hors champ à gauche. La profondeur de référence est estimée à 32 m. La fonction project convertit l’avancement en abscisse. La fonction road suit la bordure avec un raccord doux à l’entrée. La taille des véhicules dépend de leur profondeur.
- TrafficManager attribue l’accès à une voie partagée à sens unique. L’enveloppe tient compte de la longueur du véhicule et de son encombrement apparent. DockManager réserve le poste central à un seul porteur. Le poste se libère après la dépose et le dégagement du camion. Les autres emplacements photographiés restent occupés. ForkliftController limite les déplacements du chariot au couloir entre les zones occupées.
- depot.js gère le Canvas, les couches de la palette et des fourches, les jantes, les feux, les reflets et le tri par profondeur. Les véhicules routiers peuvent masquer le chariot. Les masques des obstacles fixes sont définis par les zones exclues des trajets. Le rendu réutilise les surfaces d’éclairage et s’arrête hors écran. Les fichiers image originaux restent intacts.

### Démonstration et limites

Ouvrir index.html normalement pour la présentation. Pour afficher les tracés, les enveloppes, les états, les vitesses et la cadence, ouvrir `index.html?depotDebug=1#dashboard`. Le paramètre reste absent en utilisation normale. Le profil permet de choisir l’éclairage de l’entrepôt ou l’heure de Casablanca. Les réactions aux opérations validées et le signal de rupture restent actifs.

Cette simulation en 2,5D utilise une photographie et des vues fixes de véhicules. Les distances sont calibrées visuellement. Les semi-remorques stationnées ont des feux animés et restent intégrées à la photo. Aucun demi-tour, accostage articulé ou braquage en trois dimensions. Les quais et les transferts illustrent l’activité sans représenter un suivi GPS ni un état réel du site.

### Contrôles

- [logistics.cjs](tests/tests_automatises/logistics.cjs) teste le dégagement des extrémités, la rotation, le freinage, les distances, l’exclusivité du transfert et la manutention. Dix minutes simulées ont produit 58 véhicules et 12 cycles complets du chariot. L’espacement minimal mesuré dans le modèle est de 3,87 m. À 24, 30, 60 et 144 Hz, le même état est retrouvé après 100 secondes. Les trois tests de simulation et les treize tests métier passent.
- [depot.cjs](tests/tests_automatises/depot.cjs) a vérifié Chrome sur six tailles de 390 × 844 à 1 920 × 1 080, quatre ambiances et cinq opérations. [depot-motion.cjs](tests/tests_automatises/depot-motion.cjs) a vérifié le rendu actif, la pause hors écran, la reprise, le mode réduit et la navigation dans Chrome et Edge. Firefox et Safari n’ont pas été testés.
- Le rendu de contrôle de 85 secondes a été échantillonné dans Chrome. La vidéo de présentation au coucher du soleil est un rendu à horloge contrôlée de 1 350 images à 30 images/s, avant la dernière mise en cache des halos. Cette cadence est indépendante du débit réel du navigateur.
- Sur 120 intervalles requestAnimationFrame dans Chrome automatisé à 1 920 × 1 080, sans diagnostic, la moyenne observée est de 49,3 images/s. L’intervalle médian vaut 16,7 ms et le 95e centile 35,2 ms. Le débit varie avec le matériel et la charge. Les 60 images/s stables restent un objectif.

## Captures réelles

| Format | Avant | Après |
|---|---|---|
| 1440 px · sombre | [Avant](tests/preuves/nebula/avant-1440-dark.png) | [Après](tests/preuves/nebula/apres-1440-dark.png) |
| 1440 px · clair | [Avant](tests/preuves/nebula/avant-1440-light.png) | [Après](tests/preuves/nebula/apres-1440-light.png) |
| 390 px · sombre | [Avant](tests/preuves/nebula/avant-390-dark.png) | [Après](tests/preuves/nebula/apres-390-dark.png) |
| 390 px · clair | [Avant](tests/preuves/nebula/avant-390-light.png) | [Après](tests/preuves/nebula/apres-390-light.png) |

