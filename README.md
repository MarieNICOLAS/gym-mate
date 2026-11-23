# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Firebase

Firebase and AsyncStorage are already declared in the project dependencies.
The Firebase project settings are exported from `src/firebase/config.js`.
Import `auth` and `db` from `src/services/firebase.ts` in application services;
do not initialize Firebase again in screens.

Authentication uses AsyncStorage persistence on Android and iOS, and Firebase's
default browser persistence on web. `src/types/firebase-auth.d.ts` declares the
React Native persistence export missing from Firebase's public TypeScript types.
Analytics is not initialized because the Firebase JS SDK does not support it on
React Native.

In the Firebase console, enable the required Authentication sign-in providers,
create the Cloud Firestore database, and configure its access rules before using
these services. Initialization alone does not verify database access. After
implementing sign-in, close and reopen the mobile app to verify session restoration.

## Base Firestore et données de démonstration

La couche de données complète (types, services, règles, index et seeds) est documentée
dans [docs/database.md](docs/database.md). Démarrage local : `npm run db:emulators`,
puis `npm run db:seed` dans un autre terminal. Les comptes Lina, Sami et Nora et toutes
les collections du sujet sont préparés dans le projet local `demo-gymmate`.
Tests : `npm run typecheck` et `npm run db:test` (Node 22.18+/24 LTS et Java 21+).
Les coordonnées des salles sont prévues pour la future recherche par distance.
Les écrans actuels ne sont pas encore reliés aux services de profil sportif et de séances.

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
