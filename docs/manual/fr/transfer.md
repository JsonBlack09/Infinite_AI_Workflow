# Exportation, importation et protection de la vie privée

## Choisissez le bon fichier

| Objectif | Action | Éléments exclus |
| --- | --- | --- |
| Déplacer des comptes et des préférences | Exportation et importation `.octoai` ou JSON | Chats, tokens, mots de passe et clés API |
| Gardez une conversation lisible | Exporter le chat vers Markdown ou JSON | Contenu des pièces jointes et journaux d'outils |
| Préserver la connexion avant la mise à jour | Effectuer une sauvegarde protégée séparée et tester la restauration | Même les exportations de paramètres protégés par mot de passe excluent les données de connexion |

## Déplacer les préférences

1. Dans un espace de travail de confiance, ouvrez **☰ → Ouvrir les paramètres → Exportation**. Les contrôles apparaissent dans l’en-tête, sous forme de flèches dans des panneaux étroits.
2. Sélectionnez les comptes, les fournisseurs et les modèles par défaut, la reprise automatique et les profils Autopilot que vous souhaitez. Examinez les étiquettes et les instructions pour les informations privées.
3. Choisissez un fichier `.octoai` protégé par mot de passe. Gardez le mot de passe séparément. Lisible JSON est approprié uniquement lorsque vous contrôlez l'accès au contenu.
4. Sur la destination, choisissez **Importation** et vérifiez les ajouts et les modifications. Les comptes existants conservent leur ordre et leurs paramètres. Les nouveaux profils Pilote automatique apparaissent désactivés dans cet espace de travail.
5. Ouvrez **Connexions → Se connecter** pour chaque nouveau compte. Entrez à nouveau le protocole, le point de terminaison, le modèle et la clé dans les paramètres Modèle API. Vérifiez les permissions et exécutez un [court test](start.md) pendant que l'installation d'origine est toujours disponible.

## Déplacer des groupes de comptes

Choisissez chaque membre de chaque groupe. Si A utilise B, incluez aussi tout B. Les groupes partiels et vides sont ignorés. L’exportation des paramètres du modèle exclut les groupes. L'importation ignore les groupes qui entrent en conflit par nom, ID ou appartenance avec un groupe enregistré. Vérifiez l'action à la limite et réattribuez les groupes aux dossiers de chat.

## Enregistrer une conversation

Sélectionnez **⋯ → Exporter le chat…** sur la ligne de chat. Choisissez une partie ou la chaîne entière. Le fichier comprend les demandes, les réponses, les horodatages et les noms des pièces jointes. Le chat JSON ne peut pas être importé comme paramètres. Supprimez les données et le code privés avant de partager un fichier.

## Où les données vivent

Le service stocke le [Résumé des messages précédents](rotation.md) et l'ID du dernier message qu'il couvre dans la base de données de chat. Les exportations de paramètres excluent les deux.

Les connexions texte appartiennent à votre profil VS Code. Leurs clés et identifiants de navigateur utilisent SecretStorage. Le texte et l'historique ACP dépendent de l'espace de travail. Le service stocke les conversations, les files d'attente et les statistiques dans SQLite local. La connexion peut dépendre du magasin d'informations d'identification du système et des profils CLI distincts. Les brouillons en mémoire peuvent disparaître lorsque la vue est fermée.

Pour préserver la connexion lors d'une mise à niveau, sauvegardez séparément la liste des comptes, les stratégies de connexion et les documents d'authentification appropriés à chaque méthode de connexion. Protégez la sauvegarde, excluez les conversations et testez la restauration en dehors du profil de travail. Gardez l'installation originale intacte si la vérification échoue. Les sessions révoquées peuvent nécessiter une nouvelle connexion.
