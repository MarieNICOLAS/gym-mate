# GymMate

Application mobile pour trouver des partenaires dans sa salle, proposer un entraînement et discuter après acceptation. Les écrans comprennent le profil, le choix de salle, les demandes, le calendrier et la messagerie.

## Démarrage local sous PowerShell

Node 24 LTS et JDK 21 recommandés. Le projet utilise Expo SDK 57, React Native 0.86.3, React 19.2.3, TypeScript ~6.0.3 et Firebase ^13.0.0. Voir [les commandes](docs/commandes.md), [les parcours](docs/parcours.md) et [le suivi](docs/suivi.md).

```powershell
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run setup
npm run db:emulators
```

Dans un second terminal à la racine du projet, une fois Auth et Firestore prêts, lancer les commandes suivantes.

```powershell
npm run db:seed
npm start
```

Le seed affiche les identifiants locaux. Pour une première acceptation sur une base neuve, utiliser Sami et Jade, puis Nora pour vérifier l'accès extérieur. Lina et Sami ont déjà une conversation.

## Configuration Firebase

La sélection du mode est obligatoire dans `.env.local`. Le module `src/services/firebaseConfig.ts` valide les paramètres avant l’initialisation dans `src/services/firebase.ts`. Après tout changement, arrêter Expo, lancer `npm start -- --clear` et recharger l’application.

- En local, conserver `EXPO_PUBLIC_USE_FIREBASE_EMULATORS=true`. Les valeurs distantes sont ignorées. Utiliser 127.0.0.1 pour le navigateur du PC ou 10.0.2.2 pour l’émulateur Android standard. Ports par défaut 9099 pour Auth et 8080 pour Firestore.
- À distance, choisir `false`, puis renseigner les quatre variables Firebase Web de `.env.example` (apiKey, authDomain, projectId, appId). Pour le profil EAS preview, fournir ces variables dans l’environnement de build. Activer Email/Password et Firestore sur le même projet et configurer les règles et index. Les paramètres EXPO_PUBLIC sont intégrés au client. Ne jamais y placer de clé privée ou de compte de service.
- Pour une nouvelle installation après synchronisation de package-lock.json, utiliser `npm ci`. La commande `npm run setup` installe les dépendances, lance les tests unitaires, TypeScript et ESLint. La commande `npm run db:test` démarre les émulateurs réservés aux tests (9199 et 8180).

## Base Firestore et données de démonstration

La couche de données complète (types, services, règles, index et seeds) est documentée
dans [docs/database.md](docs/database.md). Démarrage local : `npm run db:emulators`,
puis `npm run db:seed` dans un autre terminal. Le projet local `demo-gymmate` reçoit
7 salles réelles et 11 comptes de démonstration, dont Lina, Sami et Nora.
Tests : `npm run typecheck` et `npm run db:test` (Node 22.18+/24 LTS et Java 21+).
Les coordonnées des salles sont prévues pour la future recherche par distance.
Les profils, la découverte, les demandes, les séances et les conversations sont reliés à Firestore.

## Espace utilisateur actuel

Après connexion ou inscription, l’application charge le profil Firestore. Un profil
absent ou incomplet ouvre sa complétion, puis le choix d'une salle ; une fois la salle
choisie, l'accueil affiche les prochaines séances et les salles avec leurs filtres.
Les cinq onglets sont **Découvrir**, **Demandes**, **Séances**, **Messages** et **Profil**.
Dans Découvrir, **Ma salle et ses sportifs** ouvre la liste complète. Le chevron de chaque carte révèle les sports, l’objectif, les disponibilités et le lien du profil. La loupe ouvre la recherche par salle, ville, partenaire, sport et date. Dans les autres salles, les créneaux indicatifs sont calculés à partir des horaires d’ouverture.
Dans Demandes, passe de **Reçues** à **Envoyées** et utilise **Actualiser les demandes** pour relire les données. Une demande acceptée donne accès au chat et aux séances.
L'onglet « Profil » affiche les données sportives et les informations du compte.
Les notifications de demandes et la déconnexion sont accessibles dans le header.
La découverte conserve le catalogue des salles. Seuls les sportifs de sa propre salle sont visibles.
Les anciens comptes apparaissent après leur prochaine connexion. Les limites de
synchronisation et les précautions de déploiement figurent dans [docs/database.md](docs/database.md).

## Messagerie et notifications sur téléphone

Dans **Messages**, le lien **Invitations** ouvre les demandes de séance reçues.
Après acceptation, la conversation est disponible dans Messages. Le point rouge signale un
message reçu dont la lecture n'a pas encore été enregistrée dans Firestore.
Dans **Profil** puis **Modifier mon profil sportif**, chacun peut choisir,
remplacer ou retirer sa photo, et renseigner son âge et son sexe. Ces champs
sont facultatifs. En l’absence de photo, l’avatar affiche la première lettre
du nom affiché.

Pour activer les notifications système sur un téléphone de test :

1. Installe les dépendances avec `npm install` à la racine et
   `npm --prefix functions install`. Le projet Firebase utilisé par
   l'application doit disposer du forfait Blaze pour déployer la fonction.
2. Déploie les règles et les index, puis le déclencheur Firestore sur ce même
   projet avec `npx firebase deploy --only firestore:rules,firestore:indexes,functions:notifyNewMessage --project gym-mate-c7e32`.
   Attends que l'index des messages soit actif dans Firestore.
3. Lie l'application à ton projet Expo avec `npx eas-cli init`. Configure
   [FCM v1 sur Android](https://docs.expo.dev/push-notifications/fcm-credentials/)
   ou [APNs sur iOS](https://docs.expo.dev/push-notifications/push-notifications-setup/).
   Sur Android, ajoute le `google-services.json` correspondant à
   `android.package` et référence-le dans `expo.android.googleServicesFile`.
4. Lance `npx eas-cli build --profile preview --platform android` (ou `ios`)
   et installe ce build sur le téléphone. Connecte deux comptes partenaires de
   la même salle. Autorise les notifications, place le téléphone du destinataire
   en arrière-plan et envoie un message depuis l'autre compte. Appuie sur la
   notification pour ouvrir le fil. Vérifie que le point rouge disparaît après
   lecture du dernier message non lu.

Le push utilise le projet Firebase en ligne et un build natif GymMate. Avec les
émulateurs Firebase, la messagerie et le point rouge restent testables sans
envoi de notification système.
