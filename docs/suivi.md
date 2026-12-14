# Suivi GymMate

## 14 décembre 2026 · Découverte et relations

- Le catalogue des salles reste public pour les membres connectés. Seule la salle choisie donne accès aux sportifs. Les règles contrôlent également les lectures directes et les listes de l’annuaire abrégé.
- Depuis Profil ou Messages, Mes relations charge les relations contenant l’UID courant et affiche les profils autorisés. Ouvrir le chat utilise la clé de paire. Une seconde acceptation conserve cette clé.
- Les tests de règles ont été modifiés depuis la dernière exécution des 17 scénarios. Relancer `npm run db:test` avant validation. Sur téléphone, vérifier qu’un changement de salle affichée masque les sportifs et que deux demandes acceptées donnent un seul partenaire.

## 14 décembre 2026 · Sprint 1 · Tests validés, commit en attente

### Dernière vérification

Expo 57.0.23 et Expo Router 57.0.21 rétablis après détection d’un mélange des versions 52 et 58. TypeScript utilise `bundler`. TypeScript, ESLint, 9 tests unitaires et export Android réussis. Arbre npm valide et simulation de `npm ci` réussie.

Le [journal de tests](tests-database.md) confirme 17 succès sur 17 après les mises à jour ciblées, y compris le profil avec photo et sept disponibilités. Avec les 9 tests unitaires, les 26 tests automatisés passent. Le parcours sur téléphone et l’installation depuis un clone propre restent à vérifier.

L’audit initial comptait 22 alertes. La commande forcée a produit 51 alertes, dont une critique, et installé Expo 52, Router 58 et Firebase Tools 13. Éviter les changements majeurs automatiques avec `--force`.

| Audit après restauration, avant mises à jour ciblées | Modérées | Élevées | Critiques | Total |
|---|---:|---:|---:|---:|
| Toutes les dépendances | 19 | 14 | 2 | 35 |
| Hors dépendances de développement | 8 | 13 | 2 | 23 |

| Audit après mises à jour ciblées | Modérées | Élevées | Critiques | Total |
|---|---:|---:|---:|---:|
| Toutes les dépendances | 18 | 6 | 0 | 24 |
| Hors dépendances de développement | 7 | 5 | 0 | 12 |

Les alertes critiques concernant shell-quote et websocket-driver ont disparu après passage aux versions 1.12.0 et 0.8.3. Firebase 13.5.0, Firestore 4.21.0 et grpc-js 1.14.7 sont installés avec Expo 57. Le rapport hors dépendances de développement inclut des outils Expo. Il ne suffit pas à déterminer les chemins exécutés sur téléphone.

Suivi à prévoir — examiner en priorité decode-uri-component via Expo Router et zod via la CLI Expo. Les corrections forcées proposées changeraient de versions majeures. L’index Git reste en lecture seule dans la session de travail.

### Historique des contrôles

- Configuration Firebase Web transférée dans le fichier local ignoré par Git. Le mode local reste activé sur le poste. Une valeur de mode absente ou inconnue bloque désormais le démarrage avant toute connexion.
- Vérification Git effectuée pour les exports Auth et Firestore, les fichiers de configuration locaux et les clés d’administration usuelles. Le dossier emulator-datacls reste sur disque et est ignoré.
- Tests Firestore isolés via firebase.test.json. Vérification du refus de lancement sans les ports de test avant toute suppression de données.
- Après installation sur le poste, les modules photo sont présents. Vérification du verrou réussie avec `npm ci --dry-run --offline --ignore-scripts`. Le fichier .nvmrc indique Node 24 pour éviter l’incompatibilité signalée avec Node 25.
- Les 13 erreurs et 7 avertissements ESLint ont été corrigés. Vérifications réussies sur les sources finales avec `npm run check` (9 tests, TypeScript) et `npm run lint -- --max-warnings=0`. Exports Android et Web réussis pendant la correction, avant le dernier ajustement de l’horloge et des titres.
- Le journal npm signale 19 vulnérabilités modérées, 14 élevées et 3 critiques. Examiner `npm audit` et `npm audit --omit=dev` avec accès au registre. L’audit détaillé a échoué ici (ENOTFOUND). ESLint 9 est également signalé en fin de support.
- Restent à vérifier les 17 scénarios Firestore avec `npm run db:test`, les interactions sur téléphone et une installation propre. Git refuse l’écriture de l’index dans cette session. Contrôler les sources non suivies avant les commits.

## Profil sportif et choix de salle

- Le profil est lu depuis Firestore après authentification. Un profil absent est créé lors de la sauvegarde ; une erreur de lecture propose de réessayer.
- Le formulaire valide les champs et enregistre les créneaux en minutes. Une salle existante reste inchangée lors de la modification du profil.
- Le parcours impose la complétion, puis le choix confirmé d'une salle. La salle est fixe dans cette version.
- Tests exécutés : validation métier Node (2 tests), règles et services sur émulateurs isolés (13 tests), TypeScript. Sur navigateur avec émulateurs locaux : ouverture directe déconnectée, connexion, affichage Firestore et salle, préremplissage, refus d'un nom invalide et déconnexion.
- Difficulté : une vérification des clés dans une règle de liste n'a pas empêché l'émulateur de renvoyer un ancien profil contenant un champ privé. La liste des membres est fermée provisoirement ; le service de découverte est donc indisponible avec ces règles.
- À vérifier manuellement sur mobile : inscription, changement de compte, clavier, double appui, panne réseau, sauvegarde et persistance après redémarrage, choix de salle et liens directs.
- Les règles locales ne sont pas déployées. Examiner les profils historiques et les règles réellement actives avant tout déploiement.

## Découverte, demandes, séances et messages

- La découverte utilise `memberProfilesV1`, projection sportive contrôlée par les règles ; la liste de `users` reste interdite.
- La fiche membre permet une proposition avec identifiant stable. Les demandes sont consultables, acceptables et refusables ; une acceptation utilise la transaction existante.
- Les séances ont une vue à venir et un historique. Les partenaires et leurs conversations sont affichés ; les messages sont écoutés au focus et leur envoi est repris avec le même identifiant.
- Tests : TypeScript et 13 tests Firestore sur émulateurs isolés. Recette navigateur isolée : Lina voit Sami, propose une séance, Sami accepte puis annule ; le message de Sami est visible par Lina ; Nora ne voit pas leur salle et l'accès direct à leur chat est refusé. Retour dans le chat sans doublon vérifié.
- Limite de sécurité : une écriture directe forgée sur `users` peut désynchroniser la projection publique. Voir `docs/database.md` avant déploiement. Les utilisateurs historiques sont publiés lors de leur prochaine connexion.
- Le premier essai navigateur a utilisé les émulateurs préexistants et a pu créer ou mettre à jour la projection publique du compte de démonstration Sami. Les essais suivants ont utilisé des ports isolés. Aucune donnée distante n'a été modifiée.
- À vérifier sur mobile : ergonomie et clavier, restauration de session, refus réseau et communications simultanées sur deux appareils.
