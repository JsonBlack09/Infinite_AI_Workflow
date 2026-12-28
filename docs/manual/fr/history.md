# Historique et contexte des chats

## Trouver une conversation

Recherche **Gestionnaire de session** par titre ou demande. **Actives** montre les tâches en cours et en attente. **Projets** recherche les messages non envoyés. Les titres proviennent de la première requête significative locale. **Renommer** change toute la chaîne. **Régénérer le titre** reconstruit le nom sans quota de modèle. Utilisez des dossiers pour organiser les conversations et [Groupes de comptes](groups.md) pour choisir qui travaille sur eux.

**Local** affiche les tâches des agents installés et les chats du serveur local. **Cloud** montre les API externes, VS Code les modèles et Claude Code l'historique disponible. La commutation des listes ne télécharge pas les fichiers de projet. Avec une extension compatible Claude Code, actualisez son historique cloud pour un accès en lecture seule. Il reste en mémoire jusqu'à ce que la fenêtre se ferme.

## Réutiliser une invite

Cliquez dans la boîte de message d'un agent ou modèle chat.

1. Appuyez sur **↑** pour rappeler votre dernière invite envoyée. Appuyez de nouveau pour revenir plus loin.
2. Appuyez sur **↓** pour avancer. Une pression supplémentaire après la dernière invite restaure votre brouillon et la position du curseur.
3. Pour envoyer une invite à nouveau, modifiez-la si nécessaire et appuyez sur **Enter**. Les flèches n'envoient jamais de message. L'original reste dans la conversation.

Dans un message multiligne, **↑** rappelle une invite sur la première ligne et **↓** avance sur la dernière ligne. Cela inclut les lignes qui s'enroulent pour s'adapter à la fenêtre. Ailleurs, les flèches déplacent le curseur.

Chaque chat a son propre historique. Les invites enregistrées restent disponibles après un redémarrage, y compris celles des parties antérieures de la même tâche. Recall ramène le texte uniquement. Joignez à nouveau les fichiers dont vous avez besoin. Les brouillons non envoyés sont stockés en mémoire tant que l'onglet est ouvert.

## Revisit une partie précédente

![Exemple montrant la partie quatre au-dessus de trois chats précédents](../../../media/marketplace-chat-tree.png)

Après trois commutateurs, la partie quatre est en haut. Les trois chats précédents apparaissent ci-dessous, le plus récent en premier. La recherche trouve des parties réduites. Sélectionnez **Ouvrir le chat actuel** en bas d'une partie précédente pour revenir. Comparez leurs [statistiques](usage.md).

Dans les réponses longues, cliquez sur la requête épinglée en haut pour la lire dans son intégralité. Les flèches à droite vous permettent de vous déplacer entre les demandes. Le compteur ouvre une liste avec la recherche à partir de dix requêtes chargées. Copiez un bloc de code ou un tableau seul, ou utilisez **Copier** sous la réponse pour l'ensemble du message Markdown.

## Nouveau chat avec le contexte

Sélectionnez **⋯ → Nouveau chat avec le contexte** sur la ligne souhaitée. Vous pouvez choisir une partie antérieure sans l'ouvrir.

![Menu de ligne de chat dans VS Code](../../product/vscode-chat-context.png)

Examinez le contexte de la conversation dans le nouvel onglet et la copie du texte brouillon d'une conversation ouverte. Supprimez les détails indésirables, vérifiez le dossier, les autorisations et le compte, et ajoutez à nouveau les pièces jointes. Le modèle reçoit le texte lorsque vous l'envoyez. Le chat séparé démarre sans la file d'attente et les arbres de travail d'origine. Copiez les brouillons importants avant de recharger la fenêtre.

Le brouillon préserve les orateurs et l'ordre des messages. Si vous voyez « la deuxième option », vérifiez que la réponse précédente inclut la liste des options. Pour une longue discussion, consultez le [Résumé et échanges récents](rotation.md).

## Supprimer une pièce ou une chaîne

[Exporter la conversation](transfer.md) et sauvegardez d'abord les modifications utiles de l'arbre de travail. Sur le chat actuel, **⋯ → Supprimer** indique le nombre de pièces. La suppression de toutes les parties inclut les chats réduits. La suppression d'une ligne antérieure affecte seulement cette partie. Vérifiez le compte avant de confirmer.
