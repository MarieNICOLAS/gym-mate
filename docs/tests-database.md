# Vérification de la base — 23 novembre 2026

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
