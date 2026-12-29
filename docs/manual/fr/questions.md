# Questions et approbations

Une question clarifie vos instructions. Une approbation donne accès à une action spécifique. Vérifiez l'opération, le dossier de travail et les fichiers avant d'accorder l'accès.

## Répondre à une question

Dans les chats locaux Codex et Claude Code, le formulaire apparaît au-dessus du champ de saisie. Une question ouverte ajoute **?** à côté du chat et le garde dans **Actives**. Répondez aux questions de texte ordinaire dans le chat.

## Déplacer entre les questions

Le formulaire affiche une question à la fois.

![Question 1 ou 2 avec boutons de navigation, de réduction et d'arrêt](../../product/vscode-question-first-0933.png)

1. **1/2** signifie la question 1 sur 2. Utilisez la flèche droite pour lire la question suivante sans répondre. Retournez avec la flèche gauche.
2. Sélectionner une option permet de passer à la question suivante sans réponse. Pour les choix multiples ou le texte personnalisé, utilisez **Suivant**. Enter dans un champ de texte active le bouton actuel. Shift+Enter insère une ligne.
3. Revenez à toute question obligatoire ignorée, vérifiez vos réponses et soumettez le formulaire.
4. Utilisez **×** ou Esc dans le formulaire pour arrêter la tâche. Votre brouillon principal de chat reste en place.

![Question 2 ou 2 demande le nom du fichier et inclut le bouton de soumission](../../product/vscode-question-second-0933.png)

## Réduire une demande

Sélectionnez la flèche vers le haut à côté de **×**. Une seule ligne affiche **En attente de réponse** ou **En attente d'approbation**. Vous pouvez lire le chat pendant que l'agent attend. Sélectionnez la flèche vers le bas pour revenir à la même page avec votre texte et vos sélections intactes.

![Question de nom de fichier réduite sur la page 2 de 2](../../product/vscode-question-folded-0933.png)

Vous pouvez également réduire les demandes d’approbation, les formulaires MCP et les invites d’agent ACP. Le bouton **×** arrête toujours la tâche lorsque la requête est réduite.

**Envoyer** répond à la requête courante. La fermeture du formulaire arrête la tâche dans ce chat, y compris les autres demandes en attente. La file d'attente attend que vous la repreniez. Les autres chats se poursuivent indépendamment. Les compilations antérieures pouvaient continuer à fonctionner après avoir fermé une question.

Quand on lui demande d'exécuter une commande, de modifier un fichier ou d'utiliser un outil, **Refuser** refuse cette action. La croix **Arrêtez de courir** arrête toute la tâche. Les modifications déjà effectuées restent sur le disque.

## Réponses dans le chat

![Les deux réponses montrent le format CSV et le nom de fichier choisi](../../product/vscode-question-answers.png)

L'envoi d'un formulaire laisse un message dans le chat. Chaque question affiche les options que vous avez sélectionnées ou le texte que vous avez saisi. Développez une question avec une flèche pour consulter ses options et descriptions originales. Vous pouvez copier les réponses.

La réouverture du chat affiche également les réponses enregistrées par les versions précédentes. Si une version antérieure tronquait une réponse longue, seule la partie enregistrée est disponible. Les champs privés et les brouillons non envoyés restent hors de ce message. Les réponses aux questions jointes à un message apparaissent toujours comme des messages de chat ordinaires.

## Applications et formulaires MCP

Vérifiez le compte sélectionné et l'accès demandé lorsque Codex propose une connexion à l'application. Pour un formulaire MCP, inspectez le nom du serveur et les champs. **Envoyer** soumet vos réponses. **Refuser** refuse la demande. La fermeture d'un formulaire MCP ou du dernier onglet de chat avec ce formulaire arrête la tâche. Gardez les secrets hors de la forme. Vérifiez la destination avant de suivre un lien.

Les formulaires ACP avec des choix fixes ou plusieurs champs nécessitent votre entrée. Les réponses automatiques peuvent remplir un champ de texte libre. Si un formulaire disparaît avant que vous puissiez répondre, cochez [Paramètres du pilote automatique](autopilot.md).
