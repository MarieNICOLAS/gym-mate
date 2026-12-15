# GymMate | Revue stricte du 14 décembre 2026

**Sprint 3 du 14 décembre.** La [revue des demandes, du calendrier et des messages](sprint-3.md) complète cet audit historique. Les contrôles de concurrence et d’accès restent à confirmer sur émulateurs.

**Mise à jour après le sprint 2.** Cet audit décrit la révision initiale indiquée ci-dessous. La découverte restreinte et Mes relations sont depuis intégrées. Les cartes et les cinq onglets ont été alignés sur le sujet. Consulter le [suivi](suivi.md) pour les résultats actuels et les vérifications restantes.

**Décision proposée · différer le dépôt Teams.** Le parcours métier est largement codé jusqu’à J9. Le rendu ne permet pas encore de reproduire et de prouver ce parcours sur un autre poste. Le risque principal concerne la livraison, la visibilité entre salles et les preuves de fonctionnement.

[Commandes et dépannage](commandes.md) · [Navigation et appels](parcours.md) · [Modèle de données](database.md) · [Suivi existant](suivi.md)

Périmètre étudié — copie de travail Windows, modifications locales incluses, HEAD `599335d`, sujet GymMate de 32 pages. Revue statique et contrôles locaux sans déploiement. Les références de lignes correspondent à cette copie. L’accès enseignant au dépôt distant et la configuration en ligne restent à confirmer.

## 1. Comparaison avec le barème de la page 31

Les points indiquent le poids de chaque critère. Une note chiffrée supposerait une démonstration réussie.

| Critère | Poids | État observé et preuve manquante |
|---|---:|---|
| Interface et navigation | 3 | J1–J3 présents. Stack, onglets, redirections et états de chargement, erreur et vide dans les écrans principaux. Demandes est hors des cinq onglets prévus p. 5. Vérifier clavier, retour et URL inconnue sur mobile. |
| Auth, profil et persistance | 3 | J4–J5 codés. Email/mot de passe, restauration, choix de persistance, profil modifiable, disponibilités et salle fixe. Cinq tests unitaires réussis. Redémarrage et changement de compte à prouver. |
| Salle, membres, détail | 2 | J6 partiel. Recherche par ville, profil filtré et exclusion de soi présents. Annuaire intersalles et contenu incomplet des cartes à corriger. |
| Demandes, relation et séance | 5 | J7–J8 avancés. Envoi, listes, décision, transaction, séance et historique présents. Vue Mes relations manquante. Prouver la reprise et la deuxième séance. |
| Messagerie conditionnelle | 3 | J9 codé. Contrôle du chat et de la relation, écoute des 50 derniers messages, nettoyage, brouillon et ID stable. Échange bidirectionnel en direct à rejouer. |
| Règles et tests négatifs | 2 | J10 partiel. Règles, index et tests existent. Accès intersalles à resserrer et refus Firebase à enregistrer. |
| Code, documentation et explication | 2 | J10 incomplet. Services typés, modèle et suivi présents. Installation, preuves, README et état Git bloquent la livraison. |

## 2. Revue de code priorisée

### P0 · avant toute remise

1. **Installation mobile non reproductible.** `src/services/profile-photo.native.ts:1–2` importe `expo-image-manipulator` et `expo-image-picker`. Les deux sont déclarés dans package.json en `~57.0.18` mais absents du verrou et de l’installation vérifiée. Le contrôle TypeScript échoue. Synchroniser les dépendances, versionner le verrou, vérifier `npm ci` dans un clone neuf puis TypeScript et un lancement Android.
2. **Le dernier commit ne contient pas l’application examinée.** Avant cette revue, 66 entrées modifiées ou non suivies avec `git status --short -uall`. Les écrans `src/app/dashbord/`, des hooks, le catalogue du seed, la configuration de test et le suivi figurent parmi les fichiers non suivis. Un ZIP de HEAD les omet. Préparer des commits cohérents et contrôler le contenu d’un clone propre.
3. **Export Auth et Firestore dans le dossier du projet.** `emulator-datacls/` contient notamment `auth_export/accounts.json` et un export Firestore. `.gitignore` couvre `emulator-data/` uniquement pour ce préfixe. L’export observé est non suivi. Exclure ce dossier de Git et de toute archive manuelle. Vérifier aussi les fichiers locaux d’environnement, les clés d’administration et node_modules avant remise.

### P1 · écarts au sujet et risques fonctionnels

| Constat | Preuve et impact | Correction et validation |
|---|---|---|
| Annuaire intersalles | `firestore.rules:139–147` autorise tout utilisateur rattaché à une salle à lire les résumés des autres salles. `homepage.tsx:182–184` et `database.ts:193–194` les affichent. Le nom, la salle et des sports sont accessibles. Les profils complets et les messages ont des règles distinctes. | Pour la V1 stricte p. 21, conserver le catalogue des salles et restreindre les membres à la salle du compte dans les règles et l’écran. Adapter les tests qui attendent actuellement cet accès, notamment `tests/firestore.test.mjs:107,130–131,187`. Vérifier le refus en lecture directe et en liste. |
| Mes relations absent | `database.ts:344–345` fournit `listRelations` sans appel trouvé dans les écrans. Messages affiche les chats. La requête et la vue demandées p. 25 restent à démontrer. | Ajouter une vue ou section des partenaires acceptés avec nom et lien vers le chat. Après deux acceptations, afficher une seule ligne et deux séances. |
| Configuration Firebase incomplète | `src/services/firebase.ts:15–24` sélectionne la configuration distante si le drapeau local manque. `src/firebase/config.js` contient des valeurs fixes. `.env.example` documente seulement le mode local. Écart à la p. 10. | Documenter les quatre variables publiques API_KEY, AUTH_DOMAIN, PROJECT_ID et APP_ID avec le préfixe `EXPO_PUBLIC_FIREBASE_`. Valider leur présence en mode distant et rendre le choix du mode explicite. Garder les identifiants d’administration hors du client. |
| Profils dupliqués potentiellement périmés | `database.ts:74–82` publie deux copies. `firestore.rules:121–147` contrôle les copies écrites sans imposer leur mise à jour lors de chaque modification de users. `use-auth.tsx` ignore l’échec de republication. Un ancien nom ou une ancienne photo peut rester visible. | Réduire les copies ou imposer leur cohérence à chaque changement pertinent. Rendre l’échec de synchronisation visible et rejouable. Tester la suppression de photo depuis un deuxième compte. |
| Preuve de première acceptation faussée | `scripts/seed.mjs` initialise déjà Lina/Sami et Lina/Malik avec relation et chat. Une nouvelle séance entre ces partenaires ne prouve pas l’ouverture initiale. | Utiliser Sami/Jade sur un seed frais ou deux comptes neufs. Vérifier l’absence du chat avant le premier envoi. |
| Recette obsolète | `docs/tests-database.md` annonce 11 tests le 23 novembre, `docs/suivi.md` en évoque 13. Le fichier actuel en déclare 17. Aucun tableau T01–T12 renseigné ni captures trouvées dans docs. | Conserver les résultats historiques datés. Joindre des résultats actuels et des captures anonymisées de l’app et de Firestore dans `docs/tests.md`. |

### P2 · qualité et explication

- **Cartes et accès.** `homepage.tsx:520–550` affiche nom et niveau, `gyms.tsx` nom et sports. Ajouter objectif et disponibilités aux cartes de sa salle (p. 21). La page Demandes est accessible via la cloche ou Invitations. Après acceptation, `requests.tsx:120–138` affiche un statut et recharge la liste. Le README laisse attendre une ouverture immédiate du fil. Ajouter un lien ou adapter le texte.
- **Échecs peu explicites.** `chat/[chatId].tsx:79–119` regroupe refus, document absent et problème réseau dans une seule erreur. Distinguer une panne temporaire avec bouton de reprise et un accès indisponible, en gardant un message discret pour les non-membres (p. 27).
- **Coût des lectures.** `use-inbox.tsx` crée une écoute de liste et quatre abonnements par chat. Pour 20 chats, cela représente 81 abonnements logiques avant ouverture du fil. `requests.tsx:61–84` charge les deux listes puis chaque partenaire. Mesurer sur un compte chargé, limiter les lectures et factoriser les cartes. Le nombre d’abonnements ne mesure pas à lui seul la facturation.
- **Outillage.** `npm run lint` déclenche une installation en l’absence d’ESLint. Versionner les dépendances et la configuration après vérification. Regrouper les tests de profil et Firestore dans une procédure documentée.
- **README.** Retirer les instructions de réinitialisation du modèle Expo. Ajouter versions, choix local/distant, démarrage sur téléphone, comptes de démo, limites et lien vers les preuves. Les photos et le push sont des bonus p. 32. Priorité au socle.

**À conserver.** La séparation Auth/profil, le contrôle du destinataire, les IDs stables et les règles de liaison sont pertinents. `database.ts:270–343` regroupe l’acceptation. `firestore.rules:97–116,168–213` vérifie la cohérence des documents. `firestore.rules:233–245` exige l’appartenance au chat et à la relation, l’auteur authentifié et une date serveur. Cette lecture du code doit être complétée par des refus réellement observés.

## 3. Contrôles effectués le 14 décembre

| Contrôle | Résultat observé |
|---|---|
| Environnement | Node 25.6.0, JDK 21.0.11 utilisable par son chemin direct. Expo SDK 57, React 19.2.3, React Native 0.86.3, Firebase ^13.0.0 et TypeScript ~6.0.3 déclarés. |
| `npm run typecheck` | Échec TS2307 sur les deux imports photo. |
| `node --experimental-strip-types --test tests/profile.test.mjs` | 5/5 réussis, dont disponibilités, champs optionnels et photo. Aucun écran testé par cette commande. |
| Installation à blanc hors ligne | `npm ci --dry-run --ignore-scripts --offline --no-audit` arrêté sur ENOTCACHED. L’absence des deux entrées du verrou a été vérifiée séparément. |
| Lint | Aucun verdict. Expo a tenté d’installer ESLint. Les ajouts automatiques au manifeste ont été retirés. |
| Firestore et Auth isolés | 17 tests recensés, aucun résultat actuel. Échec du raccourci Java, puis délai du hub Firebase. Une vérification locale a donné EACCES sur 127.0.0.1:4400. |
| Mobile, notifications et déploiement | Non testés. Aucun succès de bout en bout déduit des tests unitaires. |

## 4. Recette à exécuter selon la page 30

Sur un seed frais, prendre **A = Sami**, **B = Jade** dans `gym_sqy` et **C = Nora** dans `gym_paris`. Adresses locales `sami@gymmate.example`, `jade@gymmate.example` et `nora@gymmate.example`. Le seed affiche le mot de passe de démonstration. Choisir Yoga ou Fitness pour Jade. Utiliser deux sessions distinctes et un troisième contexte pour Nora.

Toutes les lignes ci-dessous sont **à exécuter**. Les références indiquent les tests déjà écrits. Reporter pour chaque ligne la date, l’appareil, le résultat observé, OK/KO, le lien de preuve et la correction éventuelle.

| Test | Manipulation et résultat attendu | Preuve conseillée |
|---|---|---|
| T01 | Créer un compte, compléter le profil, fermer et relancer avec mémorisation. Retrouver compte et profil. | Vidéo de relance mobile |
| T02 | Déconnecter A puis connecter B sur le même appareil. Aucun ancien fil ni profil de A. | Captures avant/après |
| T03 | A voit B et ne se voit pas. C reste inaccessible, y compris via l’annuaire après correction. | Écran et refus Firebase, tests lignes 176 et suivantes |
| T04 | A propose demain 18 h–19 h à B. Double appui. Une seule demande pending chez B. | ID unique et listes, ligne 314 |
| T05 | Essayer soi-même, autre salle et date passée. Aucun document créé. | Erreurs UI et refus Firebase |
| T06 | B refuse la première demande. Statut rejected, aucune relation ni chat. | Collections avant/après, ligne 365 |
| T07 | Nouvelle demande. B accepte et rejoue la décision. Une relation, un chat et une séance. | IDs et test de reprise, lignes 385 et 443 |
| T08 | Accepter un autre créneau A/B. Même paire, deux séances distinctes. | Comparer pairId et requestId |
| T09 | Échanger dans les deux sens, quitter, rouvrir. Historique intact, aucun doublon. | Vidéo des deux fenêtres, ligne 486 |
| T10 | C ouvre le lien du fil. Prouver le refus de lecture et d’envoi côté Firebase. | Test du tiers ligne 486, conserver les assertions et leur résultat |
| T11 | Contrôler le refus d’un faux auteur et d’une acceptation par A. | Sortie des tests de règles, lignes 314, 365, 385 et 486 |
| T12 | Couper le réseau de B avant acceptation, observer l’erreur, reconnecter et reprendre. Une seule séance créée. | Vidéo et décompte Firestore |

**Démo courte.** Sur une paire sans historique, montrer le profil de B, proposer une activité, vérifier pending, accepter côté B, montrer la relation et la séance, ouvrir Messages, échanger puis montrer le refus de C. Les tests automatisés emploient Alice, Bob et Carol. Ils complètent la démonstration visuelle. Utiliser une nouvelle paire si la recette précédente a déjà créé une relation.

**Ordre de reprise.** Réparer l’installation et exclure les exports, aligner la confidentialité et les relations sur le sujet, exécuter la recette, puis vérifier le rendu depuis un clone indépendant. Demander à l’enseignante si elle accepte le raccourci Invitations à la place de l’onglet Demandes.
