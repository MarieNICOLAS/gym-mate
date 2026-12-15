# Vérification de la base

## Sprint 3 du 14 décembre 2026

22 scénarios recensés. La syntaxe du fichier de tests est valide. L’exécution a été interrompue par le contrôle automatique lors d’une requête de Firebase CLI vers le service de métadonnées cloud. Aucun résultat de cette suite n’est validé pour le sprint 3. Les 27 tests unitaires exécutés séparément ne testent pas les règles.

Les nouveaux scénarios couvrent deux soumissions concurrentes, deux acceptations qui se chevauchent, la disparition d’une invitation expirée et la réception en direct sur un abonnement déjà ouvert. Le test d’historique vérifie aussi le refus d’une annulation après la fin. Les tests de demandes invalides appellent directement les règles pour isoler leur résultat des contrôles du formulaire.

## Sprint 2 du 14 décembre 2026

La suite compte désormais 18 scénarios. Après un premier refus, les listes de relations et de chats doivent rester vides. Un tiers de la même salle doit pouvoir lire le profil tout en étant exclu de la relation, du chat et des messages en lecture comme en écriture. Le compte extérieur à la salle reste testé séparément.

Syntaxe vérifiée. Le hub des émulateurs a dépassé 60 secondes sur 127.0.0.1, port 4401. Aucun scénario de cette exécution n’a démarré. Relancer `npm run db:test` en local avec Java 21. Les résultats ci-dessous concernent la version antérieure.

## 14 décembre 2026

La dernière exécution fournie de `npm run db:test`, après mise à jour vers Firebase 13.5.0, confirme **17 réussites, 0 échec, 0 test ignoré** en 13,36 secondes. Le script s’est terminé avec le code 0. Les refus attendus par les assertions de sécurité font partie de la suite. Les deux exécutions précédentes avaient également réussi.

| Groupe | Tests réussis | Contrôles |
|---|---:|---|
| Profils et catalogue | 7 | Photo et sept créneaux, choix des sports, salles, profil incomplet, accès et champs autorisés |
| Demandes et séances | 5 | Reprise, refus, transaction atomique, concurrence, annulation et fin de séance |
| Messages et droits | 4 | Accès du tiers refusé, auteur et texte, accusés privés, jetons push, clé de paire |
| Données de démonstration | 1 | Création et réexécution du seed |

Depuis cette exécution, les assertions exigent aussi le refus de lecture de l’annuaire d’une autre salle, une relation unique par partenaire et une liste vide pour le tiers. Ces modifications restent à tester sur émulateur. Cette suite ne vérifie pas le rendu mobile.

## 23 novembre 2026

Exécuté : `npm run db:test`, Node 24.22.1, Java 21.0.11, Firebase CLI 15.37.0,
émulateur Firestore 1.22.0 et Auth, projet local `demo-gymmate`.

Résultat : **11 tests réussis, 0 échec**. TypeScript : `npm run typecheck` réussi.

| Scénario automatisé | Résultat |
|---|---|
| Salles : lecture authentifiée, écriture cliente refusée | OK |
| Brouillon, reprise sans écrasement, profil complet avant choix, salle fixe | OK |
| Profils : même salle, types/tailles, chaque disponibilité, 7 créneaux valides | OK |
| Demandes : envoi/reprise, listes, autre salle, date passée, faux expéditeur | OK |
| Refus : destinataire uniquement, pas de relation, réponse définitive | OK |
| Acceptation isolée et batch forgé refusés, aucune écriture partielle | OK |
| Acceptations simultanées et répétées ; seconde séance, même relation/chat | OK |
| Annulation conserve le chat ; done seulement après fin ; immutabilité | OK |
| Messages : relation requise, auteur, texte, immutabilité, tiers refusé, écoute | OK |
| Lecture d'une relation absente : seuls les UID exacts de la paire | OK |
| Seed : collections, comptes Auth utilisables, second passage sans écrasement | OK |

Les messages PERMISSION_DENIED des essais négatifs sont attendus. Le seed utilise le
SDK Admin pour préparer les fixtures ; les tests de droits utilisent le SDK client.

Ces résultats couvrent la couche de données, pas tous les tests d'interface T01–T12
du PDF : restauration mobile, navigation, nettoyage lors du changement de compte et
réseau coupé restent à vérifier lors du branchement des écrans. Aucun déploiement
Firebase distant n'a été effectué. Les index de production restent à déployer.
