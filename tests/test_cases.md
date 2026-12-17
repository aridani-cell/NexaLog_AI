# Plan de tests NexaLog AI

Les fichiers `tests_automatises` contiennent les scénarios réellement exécutables. Pour chaque ID, le [rapport](rapport_tests.md) indique le résultat observé et les limites de la vérification.

| ID | Fonction | Données d’entrée | Résultat attendu | Prototype ou livrable |
|---|---|---|---|---|
| T01 | Créer et modifier | Client fictif et panier multiligne | Brouillon chiffré, modification avant confirmation, promesse saisie après confirmation | ERP, test Node et navigateur |
| T02 | Rupture | Quantité supérieure à tous les stocks | Confirmation refusée, registre intact | ERP, test Node |
| T03 | Réservation | Deux lignes identiques d’une unité | Une ligne de 2, hausse du réservé de 2, physique constant | WMS, test Node |
| T04 | Annulation | Commande confirmée avec stock engagé | Stock réservé libéré, physique inchangé | ERP/WMS, test Node |
| T05 | Expédition | Commande préparée et transporteur valide | Suivi, décrément réservé/physique une fois, nouvelle expédition refusée | TMS, test Node et navigateur |
| T06 | Livraison et retard | Horloge avancée de 100 ou 120 h | Livraison clôturée, date réelle après promesse et ATemps = 0 | TMS, test Node et navigateur |
| T07 | Réception | 10 unités sur SKU-001 | Physique +10, réception liée au mouvement et au fournisseur | WMS, test Node |
| T08 | Ajustement et réservations | Comptage sous réservé, puis comptage admissible | Refus atomique, ajustement tracé et conservation | WMS, test Node |
| T09 | Transfert | 4 unités CASA → TNG | Deux lignes, quantités globales conservées | WMS, test Node |
| T10 | Retour | Deux unités livrées, contrôle revendable puis non revendable | Réintégration après contrôle positif, refus des dépassements | Retours, test Node |
| T11 | Anomalies | Un écart rare étiqueté, écart-type nul et 3 observations | Détection et cas limites, commentaire d’alerte conservé | IA, test Node et navigateur |
| T12 | Prévision | Série croissante puis série nulle, alpha = 1 | Test séparé, MAE 10 et WAPE 20/150, WAPE indéfini si demande nulle | IA, test Node |
| T13 | Optimisation | Panier admissible, délai < 1 jour, somme des poids erronée | Score normalisé, exclusion ou refus selon le cas | IA, test Node et navigateur |
| T14 | Persistance JSON | Commande confirmée, actualisation, export et restauration | Même commande restaurée, seuil et journal conservés dans la session | IndexedDB, test navigateur |
| T15 | Reproductibilité | Même graine et mêmes paramètres | Égalité des états générés, autre graine donne un autre état | Générateur, test Node |
| T16 | Intégrité | Jeu généré, puis client inconnu injecté | Clés valides, chrono conforme, sauvegarde corrompue refusée | Schéma, test Node |
| T17 | Formules KPI | Six faits synthétiques et période vide | OTD 2/3, OTIF 1/3, coût 40, délai 20, exactitude 1/2, productivité 0,4 et vide sans dénominateur | Mesures JS, test Node |
| T18 | Qualité | 30 défauts dans le fichier livré | 5 000 commandes corrigées identiques à la référence | Export et règles de nettoyage, test Node |
| T19 | Export Excel | Jeu initial, puis jeu interactif | 18 feuilles, montants réconciliés et téléchargement d’un fichier `.xlsx` | Excel et navigateur |
| T20 | Sécurité | +0 puis +2 unités | Pas de gain à zéro, baisse du taux et surcoût calculé à +2 | IA, test Node |
| T21 | Agile | Déplacer US01 vers En cours | Statut et date persistés, points issus du journal | Kanban, test navigateur |
| T22 | Ouverture locale | Navigateur sans requêtes réseau, 1440 px puis 390 px | 17 écrans, graphique actif, console propre et interface sans débordement | Chrome / file:// |
| T23 | Traçabilité fictive | `DEMO000000001` | Produit SKU-001 trouvé, filtre appliqué au WMS | Scanner clavier, test navigateur |
| T24 | Concordance Power BI | Classeur de référence, mêmes période et sites | Résultats des mesures Desktop égaux aux résultats JSON à l’arrondi près | Power BI Desktop |
