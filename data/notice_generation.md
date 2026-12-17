# Notice de génération du jeu NexaShop

| Paramètre | Jeu livré |
|---|---|
| Graine | `20261210` |
| Algorithme pseudo-aléatoire | Mulberry32, opérations entières 32 bits |
| Demande historique | 5 000 commandes de décembre 2024 à novembre 2026 |
| Référentiels synthétiques | 150 produits, 1 200 codes clients, 3 entrepôts, 5 transporteurs, 15 fournisseurs |
| Registres | 15 tables, dont 6 dimensions et 9 tables de faits |
| Faits de référence | 43 142 lignes réparties à leur grain métier |
| Dégradations | 30 traces, toutes dans `Fact_Commandes` |
| Unités | quantités entières, MAD à deux décimales, durées en heures, horodatages UTC |

Le même moteur JavaScript alimente le site et le fichier Excel livré. Le paramètre de graine, les bornes et les volumes suffisent à reproduire le jeu propre. Le calendrier couvre aussi les expéditions en fin d’historique, les opérations de démonstration et les trois mois de prévision. Dans le générateur, la demande est pondérée en novembre et en décembre et s’atténue les week-ends. Les paniers privilégient certaines références, et des réceptions périodiques compensent imparfaitement la consommation. Les sites historiques sont choisis par zone, d’où des ruptures et des livraisons partielles. La fiabilité fictive du transporteur module les retards. Coût et délai varient selon le panier et le scénario de transport.

Chaque stock débute à zéro. Les réceptions, réservations, expéditions et remises en stock sont comptabilisées dans le registre. Le comptage d’inventaire synthétique observe un écart et laisse le solde inchangé. Dans le WMS interactif, un ajustement validé corrige le solde et ajoute une observation. Une rupture historique indique une ligne non servie intégralement faute de stock. Un brouillon non affecté est absent du dénominateur.

## Jeu principal destiné au nettoyage

Pour chaque défaut, l’onglet `Defauts_Injectes` contient le type, la table, la clé de commande, le champ et la valeur de référence. L’ordre est déterministe.

| Défaut de fichier | Nombre | Localisation | Traitement Power Query |
|---|---:|---|---|
| Doublon exact | 10 | Copie des dix premières commandes affectées, ajoutée en bas de feuille | `Table.Distinct` sur l’ensemble des colonnes métier avant normalisation. Les clés contradictoires déclenchent une erreur. |
| Code client vide | 10 | Commandes affectées aux positions 11 à 20 | Jointure sur `CommandeID` vers les codes clients uniques des lignes. Contrôle des conflits. |
| Casse et blanc parasite | 10 | Commandes affectées aux positions 21 à 30 | `Text.Clean`, `Text.Trim` et `Text.Upper`. Contrôle des clés étrangères. |

Le classeur [propre](reference_propre/NexaLog_AI_Reference_Propre.xlsx) permet le rapprochement. Les défauts de nettoyage sont distincts des écarts métier d’inventaire et n’entrent pas dans la validation du Z-score.

## Contrôles

Le contrôle compare les clés et colonnes des commandes corrigées à celles du classeur propre. Sur le jeu livré, 5 010 lignes brutes aboutissent à 5 000 commandes. L’exactitude des lignes de commandes passe de 99,60 % à 100 %. Les autres feuilles opérationnelles restent identiques. La fraîcheur des commandes mesure le retard de collecte entre la dernière commande et la clôture simulée, environ 0,23 jour.
