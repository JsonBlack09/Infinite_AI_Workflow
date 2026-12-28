# Travailler avec des fichiers de projet

## Choisissez le dossier et le modèle

Utilisez le contrôle de dossier à côté du bouton de nouveau chat. Commencez dans un répertoire, sous-dossier ou extrait Git vide. L'extension conserve le sous-dossier que vous avez choisi et vous laisse la création du dépôt. Choisissez un dossier pour un nouveau chat. Après le début du travail, le changement de dossier ouvre un onglet séparé et laisse la tâche et le brouillon d'origine intacts.

Choisissez un modèle disponible et un niveau de raisonnement si pris en charge. Les choix de fournisseur peuvent différer. Revérifiez le raisonnement après avoir changé de modèle. Dans un chat pris en charge, `/status` affiche la configuration d'exécution.

## Choisissez votre accès

| Mode | Convient pour les |
| --- | --- |
| **Lecture seule** | Exploration du code et planification des changements |
| **Espace de travail** | Modifier des projets avec des demandes d'autorisation pour révision |
| **Accès complet** | Tâches approuvées qui nécessitent des commandes ou des fichiers en dehors du projet. Les invites ordinaires peuvent être contournées |

Dans un chat local Codex ou Claude Code, utilisez le contrôle d'accès à côté du composeur ou entrez `/permissions read-only`, `/permissions write` ou `/permissions full-access`. La modification de l'accès pendant une exécution interrompt l'étape en cours et reprend la tâche avec les nouvelles autorisations. Les mesures antérieures demeurent en place. La reprise peut utiliser le quota.

Les profils API ont [Permissions supplémentaires](api.md). Avec ACP le programme installé contrôle l'accès. Le pilote automatique ne traite que les demandes qui atteignent réellement le chat.

## Exemple de correction avec un résultat vérifiable

1. Utilisez `git status --short` dans un test de checkout pour enregistrer les modifications en attente. Commencez par **Lecture seule**.
2. Demandez « Trouvez la fonction d’exportation CSV. Expliquez ce qui arrive à une virgule à l’intérieur d’un nom de produit et proposez un test minimal. » Vérifiez le chemin et la fonction dans le projet.
3. Examinez le plan et passez à **Espace de travail**. Demandez un test de régression avec `Coffee, whole bean`, une reproduction et un correctif. Examinez la commande de test suggérée séparément.
4. Utilisez `/diff` ou la vue Git de l'éditeur. Vérifiez que l'analyse de CSV produit un seul champ contenant la virgule et que les tests existants passent. Comparez les fichiers modifiés avec l'étape 1.

Utilisez le [Chat queue](queue.md) pour les modifications dépendantes dans un checkout. Choisissez des dossiers de travail distincts pour un travail indépendant. Enregistrez les modifications de l'arbre de travail dont vous avez besoin avant de supprimer une tâche plus ancienne.
