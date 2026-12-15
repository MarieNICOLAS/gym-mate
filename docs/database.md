# Base de données GymMate

Référence : GymMate_Projet_Fil_Rouge_React_Native_Firebase.pdf, édition septembre 2026,
pages 7, 17–29. Les écrans du parcours utilisent les services Firestore existants.

## Modèle et contrats

| Chemin                         | Champs                                                                                                            | Contrat principal                                                           |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `users/{uid}`                  | displayName, city, level, goal, sports, availability, bio?, photoURL?, age?, sex?, gymId, createdAt, updatedAt       | UID Authentication ; propriétaire écrit ; propriétaire et même salle lisent |
| `memberProfilesV1/{uid}`       | displayName, city, level, goal, sports, availability, bio, photoURL?, age?, sex?, gymId                           | Projection sportive vérifiée, liste limitée à la salle de l'utilisateur     |
| `gymMemberDirectory/{uid}`    | displayName, sports, gymId                                                                                       | Annuaire limité à la salle du compte connecté |
| `gyms/{gymId}`                 | name, city, address, createdAt ; location?, geohash?, description?, hours?, website?, email?, phone?              | Catalogue administré, lecture connectée, aucune écriture cliente            |
| `planningVersions/{id}` | updatedAt | Horodatage privé du compte ou de la paire, lecture par identifiant uniquement |
| `trainingRequests/{requestId}` | senderId, receiverId, members, gymId, sport, startsAt, endsAt, timeZone, message?, status, createdAt, respondedAt | Deux participants, création pending, réponse uniquement du destinataire     |
| `relations/{pairId}`           | members, gymId, sourceRequestId, createdAt                                                                        | Une relation par paire, créée lors de la première acceptation               |
| `trainingSessions/{requestId}` | requestId, relationId, members, gymId, sport, startsAt, endsAt, timeZone, status, createdAt, updatedAt            | Une séance par demande acceptée                                             |
| `chats/{pairId}`               | relationId, members, createdAt                                                                                    | Création avec la relation ; seuls ses deux membres lisent                   |
| `chats/{pairId}/messages/{id}` | senderId, text, createdAt                                                                                         | Auteur connecté, relation valide, 1–1000 caractères, immuable               |

Les dates sont des Timestamp. Les services utilisent serverTimestamp pour les dates
d'écriture. Les fixtures historiques du seed utilisent des Timestamp explicites pour
reconstituer leur chronologie. Aucun email, mot de passe ou emplacement du téléphone
dans les profils partagés. Les comptes et mots de passe appartiennent à Authentication.

Un brouillon contient tous les champs de profil, avec city/goal vides, level et gymId
nuls, sports/availability vides. Il peut être complété avant le choix d'une salle
existante. gymId devient ensuite immuable, comme demandé dans le socle.

La collection `users` reste non listable : une condition sur les clés d'un document
historique ne protège pas fiablement une requête de liste. La découverte utilise la
projection `memberProfilesV1`, dont les écritures clientes sont limitées aux champs
sportifs et contrôlées par rapport au profil du propriétaire. La sélection de salle
et les modifications depuis l'application mettent à jour cette projection dans la même
transaction. L'annuaire `gymMemberDirectory` est alimenté par ces mêmes écritures et
est soumis à la même restriction de salle que les profils complets. Les profils existants sont
publiés à leur prochaine connexion. Le seed complète l'annuaire des comptes de démonstration.
Un rattrapage administratif
des comptes historiques nécessite un audit et n'est pas réalisé ici.

Limite : les règles autorisent encore une mise à jour directe de `users` sans mise à
jour de la projection. Un client modifié peut donc laisser une ancienne copie publique
de ses propres données sportives. Une tentative de contrainte `getAfter` supplémentaire
a dépassé la limite d'expressions Firestore pour sept créneaux. Résoudre cette limite
et vérifier que `memberProfilesV1` ne contient aucun document historique non contrôlé
avant un déploiement. Les règles ne sont pas déployées automatiquement.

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
- Le catalogue comprend Pilates et Stretching. Yoga prénatal, Pilates prénatal
  et Gym douce prénatale sont proposés aux profils renseignés sur Femme. Leur
  sélection est visible dans la même salle. L'annuaire abrégé les omet.
  Une demande de séance doit cibler un sport sélectionné par le destinataire.
- L'âge et le sexe sont facultatifs. Une photo importée est recadrée et
  compressée en JPEG et enregistrée dans `photoURL` avec un plafond de 32 Kio.
  Les anciennes photos HTTPS restent lisibles.
- `bio` et `message` sont facultatifs ; les services peuvent écrire une chaîne vide.
- Pas de lastMessage/updatedAt dans les chats : ce sont des extensions facultatives
  du PDF. On évite d'introduire des données redondantes non maintenues.

## Conflits de calendrier

Une demande envoyée en attente réserve le créneau de son expéditeur jusqu’au refus ou au début prévu. En cas d’acceptation, la séance prend le relais. Deux créneaux contigus sont admis. La vérification utilise des intervalles ouverts à droite. Une demande reçue réserve le créneau du destinataire seulement à l’acceptation.

`checkCalendar` lit dans la transaction la version du compte qui agit et, à l’envoi, la version de la paire. Les requêtes serveur lisent ensuite les demandes en attente puis les séances du compte dont la fin est postérieure au début proposé. Cet ordre évite de manquer une demande qui devient une séance entre les deux lectures. Le contrôle des demandes inverses concerne uniquement le partenaire choisi. Aucun calendrier tiers n’est exposé.

Les requêtes de liste sont externes à la transaction. L’écriture de la version avec la demande ou l’acceptation permet à Firestore de rejouer le contrôle si une autre opération de l’application a modifié la même version. L’index composite de `trainingSessions` combine `members` en appartenance et `endsAt` croissant. Les règles et l’index doivent être présents sur l’environnement cible avant d’utiliser cette version.

**Limite.** Une écriture directe ou une ancienne version de l’application peut ignorer ce protocole. Les règles restreignent les participants et les changements de statut mais ne recherchent pas les intersections. Pour une garantie globale, centraliser les réservations dans un service de confiance et fermer les écritures concurrentes hors de ce service. Les demandes expirées restent dans l’historique sous leur statut de stockage initial.

## Acceptation et cohérence

`createDatabaseService(db, user.uid).respondToRequest(id, 'accepted')` lit la demande
et la relation avant toute écriture, puis écrit dans **une seule transaction** :

1. demande accepted + respondedAt ;
2. relation et chat s'ils n'existent pas ;
3. séance dont l’identifiant est requestId,
4. version du calendrier du destinataire.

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
Le catalogue du seed référence des établissements réels avec leurs adresses,
leurs sites officiels et des coordonnées pour l'itinéraire et les futures recherches
par distance. Les horaires et les contacts renseignés proviennent des fiches des établissements.

La position du téléphone reste en mémoire : elle permet de calculer la distance aux
salles, sans donner accès aux profils d'une autre salle. Pour un petit catalogue, on peut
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

| Compte               | Mot de passe local | Salle     |
| -------------------- | ------------------ | --------- |
| lina@gymmate.example | GymMateDemo2026!   | gym_sqy   |
| sami@gymmate.example | GymMateDemo2026!   | gym_sqy   |
| nora@gymmate.example | GymMateDemo2026!   | gym_paris |

Le seed crée 7 salles réelles et 56 comptes Auth de démonstration en local avec leur profil sportif.
Sur un import local existant, relancer le seed pour actualiser les anciennes fiches
fictives et les horaires des séances de démonstration issus de l'ancien seed.
Chaque profil créé par cette version comprend trois disponibilités hebdomadaires.
Marie dispose de cinq séances planifiées, d'une séance terminée, d'une séance annulée
et d'une demande reçue en attente. Les séances relient Marie à Pierre ou à Louis.
Les autres adresses de démonstration sont affichées à la fin du seed.
Les dates futures sont calculées au premier lancement. Une nouvelle exécution préserve
les documents, mots de passe et dates existants : elle ne supprime ni ne réinitialise rien.
Pour des dates de démonstration fraîches, redémarrer les émulateurs **sans import** et
relancer le seed. Les données locales non exportées disparaissent à leur arrêt.

Un export local peut être conservé dans `emulator-data/` (ignoré par Git).
Pour reprendre ses données : `npm run db:emulators -- --import=emulator-data`.
Pour conserver aussi les modifications de la démonstration, ajouter
`--export-on-exit=emulator-data`. Ne pas employer cet export pour les tests qui
réinitialisent la base. Les nouveaux clones du dépôt utilisent simplement le seed.

Le seed Admin contourne les règles : il prépare les fixtures et ne constitue pas une
preuve de leur sécurité. Les tests utilisent ensuite le SDK client soumis aux règles.

## Tests

```sh
npm run check
npm run db:test
```

La commande `db:test` utilise `firebase.test.json` et les ports 8180 et 9199.
Les tests refusent de vider Firestore en dehors de ces émulateurs locaux.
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
