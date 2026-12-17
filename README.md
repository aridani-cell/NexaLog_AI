# NexaLog AI

**Équipe du projet**

Walid HARCHAOUI, Badr SAID, Yasser MENDOUR et Abdessamad RIDANI

NexaShop est un distributeur e-commerce fictif d’électronique au Maroc. NexaLog AI relie ses entrepôts de Casablanca, Tanger et Marrakech dans un démonstrateur Supply Chain. Le projet traite le sujet A du module de génie industriel.

## Ouvrir le démonstrateur

Décompressez l’archive et ouvrez [index.html](index.html) dans Chrome ou Edge avec un double-clic. Gardez la structure des dossiers. Les librairies graphiques et Excel sont incluses. Le site fonctionne sans serveur ni installation.

Le site charge le jeu par défaut à la première ouverture. Les changements sont enregistrés dans IndexedDB pour l’emplacement local et le navigateur utilisés. Un autre navigateur, un dossier déplacé ou une session privée peuvent avoir un stockage distinct. Utilisez l’export JSON pour retrouver la même simulation sur un autre poste. Gardez un onglet du démonstrateur ouvert à la fois.

Le [démarrage rapide](DEMARRAGE_RAPIDE.md) décrit le parcours complet. Le menu **Dossier du projet** contient les dix sections de l’énoncé. Le menu **Espace opérationnel** donne accès au tableau de bord, aux commandes, aux stocks, au transport, aux retours, au centre IA et aux exports.

## Livrables

| Livrable | Fichier ou emplacement |
|---|---|
| Démonstrateur et dossier académique | [Site local](index.html) |
| Données Excel et imperfections du TP | [NexaLog_AI_Donnees.xlsx](data/NexaLog_AI_Donnees.xlsx) |
| Vérification du nettoyage | [Classeur de référence propre](data/reference_propre/NexaLog_AI_Reference_Propre.xlsx) |
| Dictionnaire et génération | [Dictionnaire des champs](data/Dictionnaire.csv), [notice](data/notice_generation.md) |
| Rapport et modèle Power BI | [Rapport natif PBIX actualisé](powerbi/NexaLog_AI_PowerBI.pbix), [projet source PBIP](powerbi/NexaLog_AI_PowerBI.pbip), [guide](powerbi/Guide_PowerBI.md) |
| Supports Scrum et preuves à compléter | [Backlog Excel](agile/Product_Backlog.xlsx), [cérémonies](agile/Ceremonies.md), [contributions](agile/Contributions.md), [journal IA](agile/Journal_IA.md) |
| Soutenance | [PowerPoint de soutenance](presentation/Presentation_NexaLog_AI.pptx), [scénario](presentation/Scenario_Demonstration.md), [questions et réponses](presentation/Questions_Soutenance.md) |
| Validation | [Plan de tests](tests/test_cases.md), [résultats](tests/rapport_tests.md), [audit](AUDIT_CONFORMITE.md) |

## Fonctionnement

L’ERP simule le passage du brouillon à la livraison. La confirmation réserve le stock disponible. L’expédition déduit une fois le physique et le réservé. Le WMS enregistre réceptions, ajustements, réservations autonomes et transferts. Le TMS estime le délai et le coût sur des liaisons fictives. Le contrôle d’un retour détermine s’il est réintégré. L’horloge des opérations simulées avance à partir de la clôture du jeu historique. Les journaux de saisie conservent l’horodatage réel séparément.

Le centre IA évalue un lissage exponentiel sur une période chronologique, classe les entrepôts admissibles par un score pondéré et détecte les écarts d’inventaire par Z-score. Les recommandations restent modifiables ou rejetables. Les résultats concernent un jeu de simulation dont les distributions et critères sont documentés dans le site.

Le classeur principal contient les 15 tables opérationnelles et analytiques, ainsi que le dictionnaire, la notice et le manifeste d’imperfections. Le modèle BI utilise des relations de dimensions vers faits, une mesure de date effective en lien inactif et une table de mesures dédiée. Le coût est compté au grain expédition et la demande au grain ligne. Le [schéma en étoile](documentation/Modele_Etoile.svg) et le [contrat de données](documentation/Contrats_et_Decisions.md) décrivent ces décisions.

## Reproduire la livraison

Les commandes suivantes s’exécutent depuis la racine avec Node.js, pour le développement uniquement.

```powershell
node scripts/livrables.cjs
node scripts/powerbi.cjs
node --test tests/tests_automatises/metier.cjs
```

Le script navigateur `node tests/tests_automatises/navigateur.cjs` nécessite Playwright et un Chromium installé. Si Playwright est fourni par un environnement de travail, renseignez `NEXALOG_RUNTIME` avec son dossier `node_modules`. Le navigateur Chrome installé est utilisé par défaut sous Windows. `NEXALOG_CHROME` permet d’indiquer un autre exécutable.

## Limites du prototype

Le navigateur est mono-utilisateur et ses rôles sont déclaratifs. Les codes de scan, distances et coûts sont synthétiques. Le PBIX contient les données actualisées. Après déplacement du dossier, renseignez le nouveau chemin Excel pour les prochains rafraîchissements dans Desktop. Les éléments de Scrum ont besoin des noms, dates, revues et validations réels de l’équipe. Le dépôt partagé doit être créé et documenté par les étudiants suivant les modalités de l’enseignant.
