# Sprint 3 — Revue du parcours GymMate

Revue du 14 décembre 2026 à partir de la révision `f1ab578`. Le parcours est implémenté. Sa validation complète dépend encore des émulateurs et de deux appareils pour les notifications.

## Constats et corrections

| Priorité | Constat | Correction ou décision |
|---|---|---|
| Haute | Une seconde demande avec un nouvel identifiant pouvait doubler un créneau. | Vérifier les chevauchements à l’envoi et à l’acceptation. Coordonner les opérations par compte et par paire. Voir les [limites du protocole](database.md). |
| Haute | Une lecture du cache local après échec pouvait être prise pour une confirmation. | Vérifier sur le serveur l’identité et le contenu du document et écarter toute écriture locale en attente. L’identifiant est conservé pour la reprise. |
| Haute | Les séances passées restaient annulables. | Refuser l’annulation après la fin dans l’écran et les règles. Afficher « À confirmer » avant la clôture manuelle. Seules les séances terminées alimentent les statistiques. |
| Moyenne | La cloche et les invitations comptaient les demandes périmées. | Dériver « Expirée » pour les deux listes et actualiser les compteurs à la prochaine échéance. |
| Moyenne | Un fuseau invalide pouvait interrompre le rendu. | Afficher les dates dans le fuseau enregistré, avec repli sur Europe/Paris. |
| Moyenne | Une notification pouvait cibler une paire qui ne correspondait pas au compte actif. | Vérifier le destinataire, la paire et le fil déjà ouvert avant affichage ou navigation. |
| Moyenne | Le jeu de démonstration proposait Fitness à Marie, qui pratique Musculation et Cardio. | Les nouvelles initialisations proposent Cardio. Les données existantes sont conservées. |
| Produit | Un filtre strict sur les sports communs empêcherait certains binômes de la démonstration. | Trier en premier les sports communs et conserver uniquement les choix du destinataire. |

## Validation avant démonstration

1. Sur une base de test isolée, vérifier la création concurrente de deux demandes qui se recouvrent, puis essayer deux horaires contigus. Contrôler aussi le refus d’une demande réciproque portant sur le même créneau.
2. Sur un jeu neuf, utiliser Pierre et Jeanne. Vérifier l’absence de chat initial, refuser une première proposition et vérifier qu’aucune relation n’apparaît.
3. Accepter une nouvelle proposition. Contrôler les deux calendriers, le chat et la relation. Accepter un autre créneau puis vérifier deux séances, une seule relation et un seul chat.
4. Envoyer un message pendant que le second compte consulte un autre écran. Vérifier le point de non-lu puis sa disparition à la lecture. Tester l’accès de Claire et d’un troisième membre de la même salle.
5. Contrôler les alertes sur deux téléphones avec une compilation native configurée pour les notifications. Le code désactive les notifications distantes dans Expo Go et en mode émulateurs. Aucun envoi réel n’a été effectué.
6. Conserver les captures et résultats. Ne pas présenter les 22 tests Firebase comme réussis tant que leur exécution complète manque.

## Découpage Git proposé

Le dépôt était propre au début de la revue. Vérifier le contenu de l’index avant chaque commit. Les chemins contenant des crochets sont littéraux.

```powershell
git add -- firestore.rules firestore.indexes.json package.json scripts/seed.mjs src/services/database.ts src/services/training.ts tests/training.test.mjs tests/firestore.test.mjs src/components/discovery-screen.tsx src/components/upcoming-sessions.tsx src/app/dashbord/requests.tsx src/app/dashbord/sessions.tsx ':(literal)src/app/dashbord/member/[userId].tsx'
git diff --cached --stat
git commit -m "fix(training): prevent overlapping proposals and expire pending requests"

git add -- src/components/message-push.native.tsx src/services/navigation.ts tests/navigation.test.mjs ':(literal)src/app/dashbord/chat/[chatId].tsx'
git diff --cached --stat
git commit -m "fix(chat): verify notification recipients and handle denied messages"

git add -- docs/sprint-3.md docs/audit.md docs/suivi.md docs/database.md docs/parcours.md docs/tests-database.md
git diff --cached --stat
git commit -m "docs: record sprint 3 review and validation limits"
```
