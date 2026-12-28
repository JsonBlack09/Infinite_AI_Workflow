# Custom API et les permissions

Ouvrez le **Paramètres → Connexions → Ajouter une connexion → Personnalisé API**. Pour un service connu, utilisez **Fournisseur cloud** et cochez [Catalogue](catalog.md). Vérifiez l'opérateur et le domaine avant de saisir une clé. Le fournisseur peut facturer les demandes.

## Remplissez la connexion

1. Choisissez une étiquette reconnaissable. Définissez le format API pour correspondre au serveur.
2. Enter la base URL avec son préfixe de version. L'extension ajoute le chemin d'opération. Le tableau utilise un exemple de domaine.
3. Enter l’ID du modèle ou choisissez **Modèles de fournisseur de charge**. Mettez la clé dans le champ de clé API. Gardez les informations d'identification et les paramètres de requête hors du URL. Les serveurs distants nécessitent HTTPS. Localhost peut utiliser HTTP sans clé.
4. Enregistrez la connexion et envoyez un message court sans données privées. La première requête vérifie l'accès au modèle. Si la découverte de modèle échoue, essayez de trouver manuellement l'ID de modèle exact.

L'activation de la rotation ou des autorisations d'agent révèle **Fenêtre de contexte en jetons (facultatif)**. Utilisez la fenêtre complète documentée par le fournisseur de modèle, des jetons 1,024 à 10,000,000. Laissez-le vide si inconnu. Ce réglage aide le service [Historique de conversation](rotation.md).

| Format | Base | Chemin résultant |
| --- | --- | --- |
| OpenAI Compléter le chat | `https://example.com/v1` | `/v1/chat/completions` |
| OpenAI Réponses | `https://example.com/v1` | `/v1/responses` |
| Messages anthropiques | `https://example.com/v1` | `/v1/messages` |

## Accorder uniquement l'accès dont vous avez besoin

Les nouvelles connexions commencent comme un chat texte. Vérifiez **… → Autorisations** sur la connexion. Les profils plus anciens peuvent conserver les subventions précédentes.

![Un profil de démonstration permet la rotation et le projet de fichiers avec des commandes désactivées](../../product/connections/vscode-permissions.png)

| Permission | Ce qui change |
| --- | --- |
| **Rotation automatique** | Ce profil peut continuer la tâche d'un autre compte. Activez [commutation](rotation.md) dans le chat ou le groupe aussi |
| **Fichiers de projet** | Un modèle qui prend en charge les outils peut travailler avec des fichiers dans le niveau d'accès du chat |
| **Exécuter des commandes** | Le fournisseur peut recevoir la sortie de commande après approbation individuelle. Les commandes peuvent accéder directement aux fichiers |

Démarrez en mode lecture seule. Demandez à l'agent de répertorier les fichiers dans un exemple de dossier et d'identifier le titre README. Comparez la réponse avec celle de l'éditeur. Avec l'accès en écriture de l'espace de travail, il peut créer un fichier ou remplacer un passage unique dans un fichier qu'il a lu.

Les outils de fichiers nécessitent des chemins relatifs, des répertoires existants et des fichiers UTF-8 jusqu'à 128 KiB. Les chemins cachés et les liens symboliques sont exclus. Les commandes s'exécutent à la racine du projet pendant jusqu'à 60 secondes avec une sortie limitée. Un tour permet jusqu'à 40 requêtes de modèle et 80 appels d'outil. Chaque commande nécessite une confirmation, même avec un accès complet.

Après HTTP 429, le service utilise le temps de réessai si fourni. Le changement saute les profils API qui manquent d'outils que la tâche a déjà utilisés. Le fournisseur peut recevoir le contenu du fichier, la sortie de commande et [Contexte de conversation](rotation.md#ce-que-reçoit-le-prochain-agent). Le contenu brut des pièces jointes est exclu de cette transmission API. [Erreurs API](troubleshooting.md).
