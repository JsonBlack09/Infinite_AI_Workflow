# Installation et premier chat

## VS Code

1. Dans VS Code 1.99 ou plus tard, ouvrez **Extensions** et recherchez [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) par **Darklight**. Recherchez `Darklight.octoai-infinite` et choisissez **Installer**.
2. Pour une installation manuelle, téléchargez le **VSIX** de [Releases](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) pour Windows, Linux ou macOS et l'architecture x64 ou ARM64 correspondante. Choisissez **Extensions → … → Installer à partir de VSIX...** et sélectionnez ce fichier.
3. Ouvrez un dossier de confiance que vous connaissez. Sélectionnez l'icône de poulpe dans la barre d'activité ou exécutez **Infinite AI Workflow: Ouvrir le chat** dans la palette de commandes.
4. L'interface commence en anglais. Utilisez le globe à côté du compositeur ou **☰ → Ouvrir les paramètres → Général → Langue de l’interface**. Choisissez **Utiliser la langue de VS Code** pour correspondre à l'éditeur. La palette de commandes suit toujours la langue de l'éditeur.

## JetBrains

Dans une version IDE 2026.1 ou ultérieure, ouvrez **Paramètres → Plugins → Marketplace**, recherchez [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) et choisissez **Installer**. Pour une installation manuelle depuis 2024.3, téléchargez le ZIP du plugin JetBrains pour votre plateforme. Sélectionnez l'archive intacte dans **Paramètres → Plugins → ⚙ → Installer Plugin depuis le disque...**.

Redémarrez si vous y êtes invité. Ouvrez un projet local de confiance et choisissez **Vue → Outil Windows → Infinite AI Workflow → Nouvelle discussion**. Utilisez les actions de la fenêtre d'outil pour les paramètres et la gestion des licences.

## Avant que vous envoyiez

Confirmez votre utilisation. Dans VS Code exécutez **Infinite AI Workflow: Licence de travail**. Le choix est stocké localement. Les particuliers peuvent utiliser le projet gratuitement, y compris le travail commercial client. Les organisations ont besoin d'une licence payante pour travailler en leur nom. Voir [Termes du projet](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) ou [Demander une licence](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml).

1. Ouvrez **☰ → Ouvrir les paramètres → Connexions → Ajouter une connexion** et [Choisissez un modèle ou un agent](connections.md).
2. Choisissez **Nouvelle discussion** ou **Enregistrer et démarrer le chat**. Pour votre premier lancement de l'agent, sélectionnez **Lecture seule** et vérifiez le dossier.
3. Demandez « Suggérer deux champs pour un rapport de commandes ». Après la réponse, demandez « Utiliser ces champs dans un en-tête CSV ». Vérifiez que les mêmes noms reviennent. Ce test ne nécessite pas de données privées ou d'accès à des fichiers.
4. Relancez la conversation à partir de la liste. Vérifiez les deux messages, nom de connexion et modèle. Si la réponse est manquante, voir [Troubleshooting](troubleshooting.md).

![Exemple de tâche, historique de chat et modifications à examiner dans VS Code](../../../media/marketplace-workbench.png)

## Modernisations

Terminez d'abord le travail actif. Lors de la mise à niveau depuis 0.7.x, désactivez l'ancienne extension, conservez ses données et redémarrez toutes les fenêtres VS Code. Vérifiez l'historique et les comptes avant de supprimer l'ancienne installation. [Exportation des paramètres](transfer.md) exclut les données de connexion.
