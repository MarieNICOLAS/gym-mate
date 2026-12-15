# GymMate | Qui appelle quoi ?

[Commandes](commandes.md) · [Audit](audit.md) · État local du 14 décembre 2026

## 1. Du démarrage à l’accueil

`package.json` désigne `expo-router/entry`. Expo Router construit les routes à partir de `src/app`. Un fichier `_layout.tsx` organise ses enfants. Un segment entre crochets reçoit un identifiant. Le dossier s’appelle bien `dashbord` dans le dépôt.

```mermaid
flowchart TD
  A["AuthProvider écoute Firebase Auth"] --> B{"Session restaurée ?"}
  B -->|Non| C["Bienvenue, connexion ou inscription"]
  C -->|Connexion réussie| D["Charger users/uid"]
  B -->|Oui| D
  D -->|Échec| E["ProfileGate"]
  E -->|Réessayer| D
  D -->|Succès| F{"Profil complet ?"}
  F -->|Non| G["/profile-edit"]
  G -->|Enregistrer et relire| D
  F -->|Oui| H{"Salle choisie ?"}
  H -->|Non| I["/choose-gym"]
  I -->|Confirmer et relire| D
  H -->|Oui| J["InboxProvider et cinq onglets"]
```

- **Session.** `src/services/firebase.ts` initialise Auth et Firestore une fois. `auth/login.tsx` appelle `setSessionPersistence(rememberMe)` puis `signInWithEmailAndPassword`. Sur mobile, le choix active AsyncStorage ou la mémoire seule. Sur le Web, il choisit la persistance locale ou de session.
- **Inscription.** `auth/signup.tsx` crée le compte, renseigne le nom Auth, puis appelle `ensureProfile`. Auth et Firestore sont deux services distincts. Un compte peut donc exister avec un profil à compléter.
- **Restauration.** Dans `src/hooks/use-auth.tsx`, `onAuthStateChanged` déclenche `loadProfile` puis `getOwnProfileFromServer`. L’UID courant et un compteur de requêtes empêchent une ancienne réponse de remplacer le profil du compte suivant. Une session restaurée peut encore rencontrer une erreur réseau au chargement du profil.
- **Navigation.** `src/app/_layout.tsx` attend Auth et les polices, rend le bandeau connecté et applique `Stack.Protected`. L’inscription est déclarée en dehors des deux groupes avec sa propre redirection. `dashbord/_layout.tsx` applique les contrôles du profil et de la salle. `saveProfile` et `chooseGym` sont suivis de `reloadProfile`.
- **Déconnexion.** `DashboardHeader` appelle `signOutOfGymMate`. Sur mobile, le service tente de retirer le jeton push, attend au plus 1,5 seconde puis appelle `signOut`. L’observateur Auth réagit et les onglets connectés sont démontés.

## 2. Carte des routes

| Destination | Entrée visible | Données ou effet |
|---|---|---|
| `/`, `/auth/login`, `/auth/signup` | Bienvenue | Authentification |
| `/profile-edit` | Première connexion ou Profil | Validation, photo et sauvegarde |
| `/choose-gym` | Profil complet sans salle | Recherche par nom ou ville, choix unique |
| `/gym/[gymId]` | Détails d’une salle | Relit la salle indiquée |
| `/dashbord/homepage` | Découvrir | Salles, partenaires, filtres, séances |
| `/dashbord/search` | Loupe du bandeau | Recherche par salle ou ville, date et, dans sa salle, partenaire et sport |
| `/dashbord/gyms` | Découvrir → Ma salle et ses sportifs | `getGym` et `listGymMembers` de la salle du compte |
| `/dashbord/member/[userId]` | Carte de sa salle | Profil et formulaire de proposition sur le même écran |
| `/dashbord/requests` | Demandes, cloche ou Messages → Invitations | `direction=received` ou `sent`, décision du destinataire |
| `/dashbord/sessions` | Séances | Séances à venir, historique et changement de statut |
| `/dashbord/chats` | Messages | Conversations et indicateur de non-lu |
| `/dashbord/relations` | Profil ou Messages → Mes relations | Partenaires acceptés, profil, nouvelle proposition et chat |
| `/dashbord/chat/[chatId]` | Messages, demande acceptée ou relation | Vérification de la paire puis écoute des messages |
| `/dashbord/profile` | Profil | Profil du compte et modification |
| `/dashbord/dashboard` | Ancienne route | Redirection vers homepage |

Les cinq onglets sont Découvrir, Demandes, Séances, Messages et Profil. Les deux listes de sportifs réutilisent `MemberCard`. La carte appelle `formatAvailability` et ouvre la fiche par identifiant. Une demande acceptée utilise `pairFor` pour retrouver le chat existant dans les deux sens de la relation.

Le bouton du bandeau et le retour Android privilégient l’historique. Sans historique, `fallbackForPath` renvoie une conversation vers Messages, une fiche de sportif vers Ma salle et les autres onglets vers Découvrir. Une adresse inconnue affiche un lien vers l’accueil. Les contrôles de lien dans `isOwnChatId` complètent la vérification du chat et de la relation côté service.

`Link` ouvre une destination, `router.replace` remplace l’entrée courante et `Redirect` redirige pendant le rendu. Le bandeau consulte `canGoBack`. Les onglets conservent l’historique avec `fullHistory`. Les routes déclarées avec `href: null` restent navigables mais n’ont pas de bouton en bas. La protection des données revient aux règles Firestore.

## 3. De la proposition au chat

Les méthodes ci-dessous viennent de `createDatabaseService(db, uid)` dans `src/services/database.ts`. Le service connaît l’utilisateur de la session. Firestore contrôle indépendamment `request.auth.uid`.

```mermaid
sequenceDiagram
  participant A as Pierre
  participant F as Firestore
  participant B as Jeanne
  A->>F: sendRequest avec ID stable
  F-->>B: listRequests au focus
  alt Refus
    B->>F: respondToRequest rejected
    F-->>A: Statut mis à jour à la relecture
  else Acceptation
    B->>F: respondToRequest accepted
    F->>F: Contrôler et valider les écritures ensemble
    F-->>A: subscribeChats reçoit le chat
    F-->>B: subscribeChats reçoit le chat
    A->>F: sendMessage
    F-->>B: onSnapshot dans le fil ouvert
  end
```

1. **Découverte.** `discovery-screen.tsx` appelle `listGyms` et `listSessions` au focus. Pour sa propre salle, `listGymMembers` filtre `memberProfilesV1` par gymId puis retire le compte courant. Pour une autre salle, l’accueil montre les détails de la salle et propose un retour à la sienne sans charger de membres. Les règles limitent aussi la lecture de l’annuaire à sa propre salle.
2. **Proposition.** `member/[userId].tsx` valide date et heures locales, convertit en Timestamp, conserve un ID dans une ref puis appelle `sendRequest`. Le service vérifie le calendrier de l’expéditeur et les propositions inverses. Le document `trainingRequests/{requestId}` naît en `pending`. Si la confirmation est perdue, le service relit le document et compare son contenu avant de conclure à un succès.
3. **Réponse.** `requests.tsx` charge les listes reçues et envoyées au focus, puis les profils. `respond` empêche une double soumission et appelle `respondToRequest`. Après succès, la liste est rechargée. Le statut Expirée est calculé à partir du début demandé. Les deux compteurs cessent de compter la demande même sans nouvelle écriture. Une acceptation donne accès au chat.
4. **Transaction.** Le service relit la demande et vérifie le destinataire. Un refus met à jour le statut et la date de réponse. Pour accepter, le service contrôle le calendrier du destinataire. Ensuite, `pairFor` trie les UID et les joint avec `__`. Si la relation manque, la transaction crée `relations/{pairId}` et `chats/{pairId}`. Elle crée `trainingSessions/{requestId}` et passe la demande à `accepted`. Les règles contrôlent l’état final avec `getAfter`. Une reprise avec la même décision vérifie les documents existants.
5. **Calendrier.** `listSessions` sélectionne les séances qui contiennent l’UID et les trie par début. `changeSessionStatus` autorise l’annulation avant la fin et la clôture à partir de la fin. Le chat reste disponible.
6. **Messages.** `use-inbox.tsx` observe les chats et les informations de chaque conversation. Le fil ouvert relit le chat et la relation puis s’abonne aux 50 derniers messages, remis en ordre chronologique. `sendMessage` valide 1 à 1 000 caractères, écrit avec un ID stable et une date serveur. La sortie du fil arrête son écoute. Les abonnements de la boîte de réception restent actifs tant que les onglets sont montés.

## 4. Trois réponses pour l’oral

**Pourquoi deux identifiants ?** Une paire de personnes peut prévoir plusieurs séances. Deux demandes acceptées entre Pierre et Jeanne donnent une relation, un chat et deux séances. La clé de paire est indépendante du sens de la demande.

**Pourquoi une transaction ?** Une acceptation sans séance laisserait le calendrier incohérent. La transaction regroupe les écritures et les règles vérifient leurs liens avant validation. Un refus ultérieur conserve les droits déjà acquis.

**Que se passe-t-il si Claire connaît le chatId ?** Le lien permet de demander une lecture. Les règles exigent que son UID figure dans le chat et la relation correspondante pour accéder aux messages. Pour le prouver, montrer les refus de lecture et d’écriture du test du tiers, puis l’écran inaccessible.
