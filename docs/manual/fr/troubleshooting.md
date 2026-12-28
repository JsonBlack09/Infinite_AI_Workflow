# Troubleshooting

Ouvrez la partie actuelle du chat. Vérifiez son état, son compte et la dernière action effectuée. Dans VS Code ouvrez **Vue → Sortie → Infinite AI Workflow**. Avant de réessayer une commande, vérifiez ses effets dans les fichiers ou le journal.

## Problèmes de connexion et de réponse

| Symptôme | Vérifier et étape suivante |
| --- | --- |
| Section no **Groupes** | Vérifiez votre version et [Mettre à jour l'extension](start.md) |
| Commandes manquantes ou service ne démarre pas | Vérifiez le profil actif, le dossier de confiance, la plateforme VSIX et le journal de démarrage. Enregistrer le travail avant de redémarrer toutes les fenêtres |
| Modèle manquant | Vérifiez l'état de la connexion, la connexion et l'accès du modèle dans ce profil. Pour un serveur local, vérifiez [Port et découverte](connections.md) |
| La connexion nécessite une fenêtre locale | Avec SSH, WSL ou conteneurs, utilisez une fenêtre locale VS Code pour la connexion au navigateur |
| Agent exécutable manquant | Vérifiez le [Nom du programme](reference.md) et le chemin d'accès de l'hôte d'extension. Redémarrez l'éditeur après l'installation |
| Modèle répond sans voir le projet | Vérifiez le dossier, le mode de chat, [Permissions de fichier](api.md) et le support de l'outil de modèle |
| HTTP 401 ou 403 | Vérifiez le login, la clé et l'accès à ce modèle spécifique |
| HTTP 404 | Vérifiez la base URL, le préfixe de version et le protocole. Évitez d'ajouter le chemin d'opération deux fois. Enter un ID de modèle manuel si la découverte échoue |
| HTTP 429 | Vérifiez l'heure de réinitialisation, les autres comptes admissibles et les actions de limite. Le chat en texte brut seul n'active pas la rotation |

## Pas de changement de compte

1. Vérifiez que la stratégie est activée et qu'aucun budget en pourcentage n'est actif. Pour les comptes API, vérifiez la rotation et l'accès aux outils utilisés précédemment.
2. Vérifiez que tous les membres du groupe éligibles sont à une limite. Les comptes occupés et les problèmes de connexion ont différents remèdes.
3. Vérifiez [Partage des directions](sharing.md). Examinez l'action du groupe demandeur, puis la stratégie et le paramètre de partage du groupe propriétaire. Sélectionner une source spécifique maintient cette limite.
4. Si le quota est renvoyé alors qu'un autre compte fonctionne, laissez la tâche courante terminer. Vérifiez quel compte prend la requête suivante.

## Un chat se bloque ou disparaît

Vérifiez les [File](queue.md), ouvrir les modifications, [questions](questions.md), les permissions, le budget et [Conditions d &apos; arrêt](autopilot.md). Pour **Livraison non confirmée** lisez d'abord l'histoire. Pour un chat manquant, vérifiez le profil, l'espace de travail, les filtres, la liste **Local** ou **Cloud** et les parties réduites. Laissez la base de données intacte.

## Signaler un problème

Dans un [Rapport de bug](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml), incluez OS et architecture, IDE et versions d'extension, méthode d'installation, type de connexion, étapes, résultats attendus et réels. Joignez un extrait de journal sanitisé sans détails de compte, code, URL de connexion ou clés.

[Signaler une vulnérabilité en privé](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md) · [Discussions](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions) · [Soutenez l'auteur via Hommage](https://web.tribute.tg/d/Xmp). Les dons sont facultatifs et ne fournissent pas de licence d'organisation.
