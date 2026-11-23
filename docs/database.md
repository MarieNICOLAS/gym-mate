# Base de données GymMate

Référence : GymMate_Projet_Fil_Rouge_React_Native_Firebase.pdf, édition septembre 2026,
pages 7, 17–29. Les écrans existants restent inchangés : leur branchement au profil
sportif et aux fonctionnalités suivantes constitue le travail d'interface à venir.

## Modèle et contrats

| Chemin | Champs | Contrat principal |
|---|---|---|
| `users/{uid}` | displayName, city, level, goal, sports, availability, bio?, gymId, createdAt, updatedAt | UID Authentication ; propriétaire écrit ; propriétaire et même salle lisent |
| `gyms/{gymId}` | name, city, address, createdAt ; location?, geohash? | Catalogue administré, lecture connectée, aucune écriture cliente |
| `trainingRequests/{requestId}` | senderId, receiverId, members, gymId, sport, startsAt, endsAt, timeZone, message?, status, createdAt, respondedAt | Deux participants, création pending, réponse uniquement du destinataire |
| `relations/{pairId}` | members, gymId, sourceRequestId, createdAt | Une relation par paire, créée lors de la première acceptation |
| `trainingSessions/{requestId}` | requestId, relationId, members, gymId, sport, startsAt, endsAt, timeZone, status, createdAt, updatedAt | Une séance par demande acceptée |
| `chats/{pairId}` | relationId, members, createdAt | Création avec la relation ; seuls ses deux membres lisent |
| `chats/{pairId}/messages/{id}` | senderId, text, createdAt | Auteur connecté, relation valide, 1–1000 caractères, immuable |

Les dates sont des Timestamp. Les services utilisent serverTimestamp pour les dates
d'écriture. Les fixtures historiques du seed utilisent des Timestamp explicites pour
reconstituer leur chronologie. Aucun email, mot de passe ou emplacement du téléphone
dans les profils partagés. Les comptes et mots de passe appartiennent à Authentication.

Un brouillon contient tous les champs de profil, avec city/goal vides, level et gymId
nuls, sports/availability vides. Il peut être complété avant le choix d'une salle
existante. gymId devient ensuite immuable, comme demandé dans le socle.

`members` est trié dans toutes les écritures pour simplifier la cohérence ; pairId est
`members.join('__')`. Les UID admis par cette convention sont alphanumériques (UID
générés par Authentication et ceux des seeds). Des UID personnalisés contenant des
séparateurs exigeraient une autre convention, comme le signale le PDF p. 25.

### Décisions techniques pour les points non précisés par le PDF

- Disponibilités : objets `{ day, start, end }`, jour 1–7, minutes 0–1440.
  Maximum technique de 7 créneaux par profil pour valider **chaque élément** dans les
  règles Firestore, qui ne disposent pas de boucle. Ce plafond n'est pas une exigence
  du PDF. Il est centralisé dans `availability()` ; les 7 éléments sont contrôlés.
- Objectif : texte de 1–200 caractères sur un profil complet (vide permis en brouillon).
- Catalogue de sports proposé : Musculation, Cardio, Fitness, Yoga, Cross-training.
  À synchroniser dans les types, les choix du formulaire et les règles si on l'étend.
- `bio` et `message` sont facultatifs ; les services peuvent écrire une chaîne vide.
- Pas de lastMessage/updatedAt dans les chats : ce sont des extensions facultatives
  du PDF. On évite d'introduire des données redondantes non maintenues.

## Acceptation et cohérence

`createDatabaseService(db, user.uid).respondToRequest(id, 'accepted')` lit la demande
et la relation avant toute écriture, puis écrit dans **une seule transaction** :

1. demande accepted + respondedAt ;
2. relation et chat s'ils n'existent pas ;
3. séance dont l'identifiant est requestId.

Les règles vérifient les documents après la transaction avec getAfter et refusent une
acceptation isolée. Elles refusent aussi les changements de participants/créneau et
la création d'une séance non liée. Une réponse répétée retourne already-processed.
Une seconde demande acceptée réutilise la relation et le chat, et crée une autre séance.
Un refus ne crée rien d'autre. Annuler une séance ne ferme pas le chat.
Une transaction nécessite le réseau ; l'écran doit conserver la saisie et proposer
de réessayer. Les identifiants d'envoi sont générés une fois par soumission et réutilisés.

## Géolocalisation

Le PDF classe cette fonctionnalité parmi les bonus (p. 32). Préparation compatible
avec le socle : `gyms.location` (GeoPoint) et `gyms.geohash` (string) sont facultatifs.
Les trois salles du seed portent des coordonnées **illustratives**, pas des adresses
de salles réelles. Les adresses sont explicitement fictives.

La position du téléphone reste en mémoire : elle permet de calculer la distance aux
salles, sans donner accès aux profils d'une autre salle. Pour trois salles, on peut
charger le catalogue et calculer les distances localement. Pour un catalogue important,
utiliser des bornes geohash puis filtrer les faux positifs par distance réelle. Le geohash
est indexé automatiquement comme champ simple. Aucun suivi GPS ni permission native
n'est ajouté ici ; l'écran de géolocalisation sera une feature distincte.

Référence technique : https://firebase.google.com/docs/firestore/solutions/geoqueries

## Utilisation locale

Prérequis : Node 22.18+ ou 24 LTS (support TypeScript natif pour les tests), Java 21+,
`npm install`. Si nécessaire, définir JAVA_HOME vers le JDK et ajouter son bin au PATH.

```sh
npm run db:emulators
# Dans un deuxième terminal, quand les émulateurs sont prêts :
npm run db:seed
```

Copier `.env.example` vers `.env.local` pour connecter Expo au projet local
`demo-gymmate`, puis redémarrer complètement Expo. Sur Android Emulator, employer
10.0.2.2. Sur téléphone, utiliser l'IP locale du PC et configurer l'écoute réseau des
émulateurs sur un réseau de confiance. Les commandes locales ne touchent pas le
projet distant `gym-mate-c7e32`.

Interface des émulateurs : http://127.0.0.1:4000.

| Compte | Mot de passe local | Salle |
|---|---|---|
| lina@gymmate.example | GymMateDemo2026! | gym_sqy |
| sami@gymmate.example | GymMateDemo2026! | gym_sqy |
| nora@gymmate.example | GymMateDemo2026! | gym_paris |

Le seed crée les trois salles du PDF, les trois comptes Auth et profils, une demande
pending, une rejected, trois accepted et leurs séances planned/done/cancelled,
une relation Lina/Sami, un chat et deux messages. Nora n'a accès à aucun échange A/B.
Les dates futures sont calculées au premier lancement. Une nouvelle exécution préserve
les documents, mots de passe et dates existants : elle ne supprime ni ne réinitialise rien.
Pour des dates de démonstration fraîches, redémarrer les émulateurs **sans import** et
relancer le seed. Les données locales non exportées disparaissent à leur arrêt.

Un export local généré est disponible dans `emulator-data/` (ignoré par Git).
Pour reprendre ses données : `npm run db:emulators -- --import=emulator-data`.
Pour conserver aussi les modifications de la démonstration, ajouter
`--export-on-exit=emulator-data`. Ne pas employer cet export pour les tests qui
réinitialisent la base. Les nouveaux clones du dépôt utilisent simplement le seed.

Le seed Admin contourne les règles : il prépare les fixtures et ne constitue pas une
preuve de leur sécurité. Les tests utilisent ensuite le SDK client soumis aux règles.

## Tests

```sh
npm run typecheck
npm run db:test
```

`db:test` démarre ses propres émulateurs et efface uniquement leur base `demo-gymmate`
entre les tests. Arrêter les émulateurs de démonstration avant ce lancement.
Les index composites sont versionnés dans firestore.indexes.json. L'émulateur ne
valide pas leur disponibilité en production : les déployer avant d'utiliser les listes.

## Projet Firebase distant

Les règles/index ne deviennent actifs qu'après déploiement. Les identifiants explicites
évitent de sélectionner un projet implicite. Examiner les données existantes avant
déploiement : un ancien format peut ne plus satisfaire ces règles.

```sh
npx firebase login
npx firebase deploy --only firestore:rules,firestore:indexes --project gym-mate-c7e32
```

Pour créer uniquement les salles sur un projet distant, utiliser le seed Admin avec
des identifiants applicatifs Google (ADC) hors du dépôt. Aucun secret Admin ne doit
être livré avec Expo. En PowerShell :

```powershell
$env:GCLOUD_PROJECT='gym-mate-c7e32'
$env:SEED_CONFIRM_PROJECT='gym-mate-c7e32'
node scripts/seed.mjs --remote --gyms-only
# Pour ajouter aussi les comptes et fixtures de démonstration :
$env:SEED_PASSWORD='<mot de passe de test choisi, 12 caractères minimum>'
node scripts/seed.mjs --remote
```

Les comptes distants sont réservés à un environnement de test. Le script refuse une
collision avec un compte existant non géré par le seed. Il n'écrase jamais les données.

## Brancher les prochains écrans

Importer `db` depuis src/services/firebase.ts, puis créer le service avec le véritable
`user.uid` de useAuth. Le service propose profils, salles, membres, demandes, relations,
séances, chats et messages. L'UID passé au service ne donne aucun droit supplémentaire :
les règles utilisent l'identité Firebase authentifiée.

Les routes Expo restent des écrans, pas des routes HTTP backend. Aucun serveur Express
ni migration SQL n'est requis. L'interface doit gérer chargement/vide/erreur, arrêter
les abonnements et vider ses données lors d'un changement de compte.
