# Sprint 2 — Exécution logistique

Démontrer réception, affectation, réservation, expédition et retours.

13 cartes · 47 points · 7 jours prévus

Rotation proposée · PO C · Scrum Master D · Développement A et B. Les tâches sont collectives.

**Travail vérifiable**

Les écrans prennent en charge la réservation, la préparation, l’expédition, le suivi et les retours. Les tests métier vérifient notamment la conservation des quantités et le refus des doubles expéditions.

**Prochaine vérification**

Rejouer une commande complète et conserver la preuve des mouvements de stock.

| Carte | Travail | Points | Test associé |
|---|---|---:|---|
| US01 | En tant que magasinier, je veux saisir une réception, afin de intégrer un lot au stock. | 5 | T07 |
| US10 | En tant que responsable logistique, je veux écarter les sites sans stock, afin de éviter une promesse infaisable. | 5 | T13 |
| US11 | En tant que responsable logistique, je veux modifier les pondérations, afin de adapter la décision aux priorités. | 3 | T13 |
| US12 | En tant que gestionnaire erp, je veux arbitrer la recommandation, afin de conserver la décision finale. | 5 | T13 |
| US13 | En tant que gestionnaire erp, je veux réserver les articles à la confirmation, afin de éviter les ventes concurrentes. | 5 | T03 |
| US14 | En tant que gestionnaire erp, je veux annuler une commande confirmée, afin de libérer la capacité de vente. | 3 | T04 |
| US15 | En tant que responsable des stocks, je veux refuser un ajustement trop faible, afin de protéger les engagements. | 3 | T08 |
| US16 | En tant que magasinier, je veux marquer une commande en préparation, afin de suivre l’avancement physique. | 2 | T05 |
| US17 | En tant que responsable transport, je veux créer une expédition avec suivi, afin de identifier le colis. | 5 | T05 |
| US18 | En tant que responsable transport, je veux enregistrer une livraison réelle, afin de mesurer la promesse. | 3 | T06 |
| US20 | En tant que service retours, je veux déclarer un retour avec motif, afin de lancer le contrôle du produit. | 3 | T10 |
| US21 | En tant que magasinier, je veux valider la revendabilité, afin de réintégrer seulement les unités conformes. | 3 | T10 |
| US22 | En tant que service retours, je veux éviter les retours en excès, afin de protéger l’inventaire. | 2 | T10 |

[Suivi des séances](../Ceremonies.md) · [Backlog](../Product_Backlog.xlsx)
