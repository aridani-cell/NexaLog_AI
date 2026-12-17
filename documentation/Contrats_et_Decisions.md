# Contrats et décisions de conception

## Transactions et données

Le contrat de version 1 est défini dans `assets/js/data.js`. Il est réutilisé par l’export Excel, le dictionnaire, le contrôle d’intégrité et le modèle Power BI. Les identifiants des données initiales sont déterministes. Les nouvelles pièces de simulation reçoivent un suffixe `-D` distinct. L’horloge métier est UTC et monotone. La date analytique `DateID` est un entier AAAAMMJJ. `DateLivraisonID` ne peut être renseigné qu’à la livraison.

Un stock est une référence à un site. La clé `StockID` concatène les deux codes. Le physique et le réservé se réconcilient par la somme signée des mouvements. Une réception stocke son fournisseur, une rupture n’engendre aucune sortie sur la quantité non servie, une annulation libère le réservé et un transfert produit deux écritures opposées. Un retour déclaré reste à contrôler. Si la décision est positive, la réintégration se fait une seule fois.

La restauration JSON vérifie version, structure, principaux types et clés, non-négativité, ainsi que l’égalité entre soldes et mouvements. Les changements sont refusés avant mutation lorsque les contraintes métier échouent. IndexedDB enregistre un état complet par transaction. L’application est conçue pour un seul onglet d’écriture, et une synchronisation multi-agent nécessiterait une API transactionnelle.

## Modèles et grains

- **Opérationnel** · `Fact_Commandes` a une relation 1:n avec `Fact_LignesCommandes` et `Fact_Retours`, et 1:0..1 avec `Fact_Livraisons`. Fournisseur et article sont reliés dans le catalogue. Produit, site, date, transporteur et client ont leurs propres identifiants.
- **BI** · les faits et dimensions conformes sont reliés directement avec un filtrage vers les faits. Les relations opérationnelles entre faits ne sont pas reproduites dans le modèle analyste. Les mesures de transport ne sont donc pas ventilées artificiellement par produit. Une sélection de catégorie s’applique aux faits portant directement `ProduitID`.
- **Dates** · par défaut, l’analyse des expéditions est faite par date de commande. Une relation inactive `Dim_Date[DateID] → Fact_Livraisons[DateLivraisonID]` est activée par la mesure `OTD par date de livraison`. La prévision utilise la date de début de mois. Les snapshots de stock sont courants, avec une date de dernière mise à jour ou de clôture.
- **MCD et dictionnaire** · la section **Base de données** du site détaille les associations et les grains. [Modèle en étoile](Modele_Etoile.svg), [dictionnaire](../data/Dictionnaire.csv).

## Hypothèses analytiques et gouvernance

Le coût logistique publié dans les KPI est le coût de transport des livraisons clôturées. La productivité retient les commandes dont une durée de travail a été enregistrée. La demande mesure les quantités demandées, y compris le manque historique. Le coût du scénario est de 1,20 MAD par unité de sécurité et par mois. Une seule rupture par SKU, site et mois peut être évitée par le stock additionnel proposé. La couverture est un ratio agrégé, à compléter par une analyse unité par unité.

La prévision de référence utilise le dernier mois. Le WAPE est indéfini pour une demande totale nulle. Le WAPE global du centre IA est calculé sur une série agrégée, le rapport utilise la somme des prévisions par référence et entrepôt. Ces deux lectures ont des usages différents et peuvent produire des prévisions globales légèrement différentes. Pour établir une comparaison reproductible, le site **KPI et Power BI** affiche la même somme désagrégée que le rapport.

La qualité des personnes, des lieux et des données se mesure uniquement sur des références de simulation. Le rôle côté navigateur est déclaratif. En entreprise, mettre en place un contrôle d’accès authentifié, des clés de lecture produit attribuées, une journalisation d’exploitation et une revue humaine explicite.
