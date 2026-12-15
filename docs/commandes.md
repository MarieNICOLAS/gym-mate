# GymMate | Fiche PowerShell

## Raccourcis Android et profils

- `npm run android:usb` relie le téléphone Android physique aux ports locaux de Firebase et de Metro via ADB. Voir les [prérequis du téléphone](../README.md#téléphone-android-avec-expo-go).
- `npm run db:members` complète les comptes sur une base locale existante et affiche les adresses. L’opération laisse les séances et les conversations intactes. Au premier démarrage sur une base vide, utiliser `npm run db:seed`.

[Parcours et appels](parcours.md) · [Audit et recette](audit.md) · 14 décembre 2026

## Démarrer en local

Ouvre deux terminaux PowerShell dans le dossier du projet. Si Windows bloque les scripts npm.ps1, utilise `npm.cmd` et `npx.cmd` à la place de `npm` et `npx`.

```powershell
Set-Location 'C:\Users\Myo\Documents\App\gym-mate'
node -v
npm -v
java -version
npm run
```

Le projet recommande Node 24 LTS et Java 21. Si le raccourci Oracle échoue sur ce poste, utilise le JDK installé pour ce terminal, puis vérifie la version.

```powershell
$env:Path = "C:\Program Files\Java\jdk-21.0.11\bin;$env:Path"
java -version
```

### Première installation ou réparation des dépendances

Avec accès au registre npm, lance la commande d’installation. Elle enchaîne npm install, les tests unitaires, TypeScript et ESLint. Vérifie le diff avant de versionner le manifeste et le verrou ensemble.

```powershell
npm run setup
npm ls expo-image-picker expo-image-manipulator
git diff -- package.json package-lock.json
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Une fois le verrou réparé, utilise `npm ci` sur un clone propre pour vérifier la reproductibilité. Cette commande remplace node_modules. Les dépendances de `functions` concernent le push distant, facultatif pour la démo locale.

Dans `.env.local`, vérifie `EXPO_PUBLIC_USE_FIREBASE_EMULATORS=true`. L’absence de ce drapeau bloque l’initialisation. Pour `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST`, utilise `127.0.0.1` sur le Web du PC ou `10.0.2.2` dans l’émulateur Android standard. Sur un téléphone, utilise l’IPv4 du PC sur le même Wi-Fi (`ipconfig`). La configuration actuelle ne précise pas d’adresse d’écoute réseau. Vérifie que les deux émulateurs écoutent sur l’interface privée du PC et que le pare-feu autorise le téléphone. Ne les expose pas sur Internet.

### Terminal 1 · Firebase

```powershell
npm run db:emulators
```

Attends le démarrage de Auth sur 9099 et Firestore sur 8080. Garde ce terminal ouvert. L’interface de contrôle est sur [localhost:4000](http://127.0.0.1:4000/). Le projet doit être `demo-gymmate`.

### Terminal 2 · Données puis application

```powershell
npm run db:seed
npm start
```

Le seed crée les comptes et les exemples manquants. Il affiche les identifiants locaux. Il conserve les documents existants et peut ajuster certains anciens horaires de démo. Inutile de le rejouer à chaque rechargement. Utilise `a` pour Android ou `w` pour le Web dans Expo. Autres démarrages possibles, un seul à la fois, `npm run android` ou `npm run web`. Pour deux comptes sur PC, sépare les sessions par deux profils de navigateur.

| Symptôme | Premier contrôle |
|---|---|
| Base vide après arrêt | Redémarre Firebase, puis lance le seed. Sans export, les données personnelles de test précédentes ne sont pas restaurées. |
| Comptes présents, connexion impossible | Vérifie projet, hôte, ports et drapeau local. Arrête Expo avec Ctrl+C puis lance `npm start -- --clear` et recharge complètement l’app. |
| Écran périmé | Appuie sur Actualiser les demandes ou rouvre l’onglet Demandes. Il se recharge au focus. Le chat utilise une écoute continue. |
| Port occupé | `Get-NetTCPConnection -LocalPort 4000,4400,8080,9099,8180,9199 -ErrorAction SilentlyContinue`. Identifie le processus avant tout arrêt. |
| Permission refusée | Vérifie l’UID connecté, le gymId et les participants. Conserve les règles actives. |

### Garder les données locales entre deux séances

À utiliser à la place du démarrage simple, dès le début de la séance. Arrête proprement avec Ctrl+C et attends la fin de l’export. Le dossier `emulator-data/` est ignoré par Git. Ne le dépose pas sur Teams.

```powershell
# Première fois
npm run db:emulators -- --export-on-exit=./emulator-data
# Démarrages suivants, si l’export existe
npm run db:emulators -- --import=./emulator-data --export-on-exit=./emulator-data
```

## Contrôler avant un commit

```powershell
npm run check
npm run lint
npm run db:test
git status --short -uall
git diff --check
git diff --cached --stat
```

`npm run db:test` démarre ses propres émulateurs sur 9199 et 8180. La suite appelle `clearFirestore()` avant chaque test et refuse de cibler les ports de démo. `npm run test:unit` teste le profil et la configuration sans émulateurs. `npm run reset-project` est un script du modèle Expo à éviter sur ce projet.

Pour une correction ciblée, sélectionne explicitement les fichiers. Exemple après réparation des dépendances uniquement.

```powershell
git add -- package.json package-lock.json
git diff --cached
git commit -m "fix: synchronize Expo photo dependencies"
```

Contrôle les exclusions avec `git check-ignore -v .env.local emulator-datacls/auth_export/accounts.json`. Avant livraison, vérifie le contenu du commit avec `git ls-tree -r --name-only HEAD`. Un ZIP de HEAD exclut tout travail local non commité.
