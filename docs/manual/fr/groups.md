# Groupes de comptes

Un groupe de comptes détermine qui peut exécuter une tâche. Un dossier de chat organise les conversations. Vous pouvez affecter un groupe à un dossier. Voir [Deux groupes avec des comptes 6 et 10](sharing.md) pour un exemple complet.

## Créer et sélectionner un groupe

1. Ouvrez le **Paramètres → Connexions**. Activez les comptes, terminez la connexion et autorisez [Rotation automatique](api.md) sur les profils API participants.
2. Sélectionnez **Paramètres → Groupes → Nouveau groupe**. Choisissez un nom unique jusqu'à 60 caractères. Les noms sont insensibles à la casse.
3. Ajoutez des membres sur l'onglet **Comptes**. Chaque compte appartient à un groupe au plus. Utilisez **…** sur un membre pour le réorganiser ou le déplacer entre les groupes.
4. Sous **Rotation**, définissez la stratégie et l'action à prendre à la limite. Sélectionnez **Sauver le groupe**.
5. Cliquez sur le **Nom du groupe** dans le sélecteur de compte pour le sélectionner pour votre prochaine demande. L'icône à sa gauche change la stratégie du groupe. Vérifiez le nom avant d'envoyer. Vous pouvez également attribuer un groupe lors de la création ou du renommage d'un dossier de conversation. **Aucune restriction de groupe** supprime cette affectation.

![L'onglet Comptes affiche six membres et un menu sur chaque ligne](../../product/vscode-groups-members-0928.png)

## Choisissez un autre groupe à la limite

![Le groupe de développement utilise l'ordre de liste et peut passer au groupe de traduction](../../product/vscode-groups-simple-0928.png)

La capture d'écran montre une destination spécifique. Pour autoriser le partage dans tous les groupes, sélectionnez la dernière option de chaque groupe.

## Comment un membre est-il choisi?

Les comptes qui peuvent démarrer maintenant ont la priorité. Parmi ceux-ci, le service préfère le moins occupé. La stratégie rompt les liens.

| Stratégie | Résultat |
| --- | --- |
| **Quota hebdomadaire le plus restant** | Le pourcentage hebdomadaire restant le plus élevé gagne. Les lectures égales suivent l'ordre de la liste |
| **Dans l’ordre** | Suivre l'ordre des membres du groupe |
| **Désactivé** | Désactive la commutation automatique. Le groupe cesse également d'offrir des candidats à d'autres groupes |

Dans un nouveau chat, **Auto** peut choisir parmi les fournisseurs éligibles. Une sélection de modèle peut restreindre le fournisseur. L'icône à côté de **Non groupé** contrôle également **Auto**. Sélectionnez explicitement un groupe pour commencer par ses membres.

## Lire le compte du groupe

![Exemple de prévision de quota en 0.9.31 avec quatre tâches sur deux comptes](../../product/vscode-account-tasks-0931.png)

**2/6** signifie que deux des six membres du groupe sont disponibles. Le **2** à côté de l'icône de personnes violette signifie que les deux sont occupés. Dans le tableau, E indique **▶ 3** et F indique **▶ 1** pour un total de quatre tâches.

- **Disponible** compte les membres du groupe connecté éligibles à la rotation sans limite actuelle, y compris les membres occupés. Les comptes empruntés à d'autres groupes sont exclus.
- Le **Icône de personnes** compte chaque compte occupé une fois.
- Un **bleu ▶** indique le nombre de tâches pour un compte, y compris les tâches en attente d'approbation. L'icône et le compteur disparaissent lorsque le compte est inactif.
- **Gratuit** compte les membres disponibles sans tâche active.

Les noms longs se terminent par un ellipse. Passez la souris sur le groupe pour voir son nom complet, ses quotas, ses heures de réinitialisation et ses conversations actives. Lorsque tout le monde est occupé, [Paramètres avancés](#paramètres-avancés) détermine quand la prochaine tâche peut commencer.

## Tri et déplacement des comptes

Ouvrez le sélecteur de compte et **Passer la souris sur le nom du groupe**. Cliquez sur le nom pour sélectionner le groupe pour le chat. Avec le clavier, focalisez le groupe et appuyez sur **Tab** pour atteindre les en-têtes de colonne.

Le tableau s’ouvre à droite de la liste de groupes ou à gauche dans une disposition de droite à gauche. Les panneaux étroits permettent de maintenir la table au-dessus ou en dessous du menu. Déplacez-vous entre les noms pour comparer les groupes. Pour trier ou déplacer un compte, accédez directement au tableau. Vous pouvez croiser d'autres noms de groupes sur le chemin.

![Exemple de prévision de quota dans 0.9.32 avec le tableau des comptes à droite de la liste des groupes](../../product/vscode-group-side-0932.png)

- **Reset** liste la réinitialisation la plus ancienne connue en premier. Un compte qui a atteint deux limites peut devoir attendre les deux. Le jour de la semaine apparaît avant l'heure locale. Passez le curseur sur l'heure pour afficher la date complète.
- Cliquez sur **Compte**, **Plan**, **5h**, **Semaine** ou **Reset**. Cliquez à nouveau pour inverser le tri. Les valeurs manquantes apparaissent sous forme de tirets et restent à la fin.
- Le tri affecte uniquement la vue. Changez l'ordre de rotation sous **Paramètres → Groupes → Comptes**.

Cliquez sur le **Un dossier à gauche de l'icône du fournisseur** pour voir l'adresse complète et les comptes de disponibilité pour d'autres groupes. Sélectionnez une destination, **Non groupé** ou **Créer un groupe...**. La modification est enregistrée immédiatement et le compte rejoint la fin de la liste de destination. Une tâche en cours se poursuit et le chat conserve son groupe sélectionné.

La table reste ouverte pour d'autres mouvements. Lorsque le sélecteur est ouvert, **Annuler** restaure le dernier compte déplacé à sa position initiale. Appuyez sur **Esc** pour fermer la liste de destination, puis le tableau, puis le sélecteur.

![Exemple de déplacement d'un compte vers un autre groupe](../../product/vscode-group-move-0929.png)

Dans cet exemple de prévision, les connexions de démonstration signalent uniquement les temps de réinitialisation. Le plan et les pourcentages de quota sont inconnus. Après le déplacement, le bouton Annuler apparaît à côté de l'adresse.

![Annuler restaure la position précédente](../../product/vscode-group-undo-0929.png)

## Quand le groupe atteint ses limites

Lorsque le basculement est activé, l'action choisie s'applique une fois que tous les membres éligibles ont atteint une limite. Un groupe vide, une erreur de connexion ou le fait que tous les membres soient occupés seuls ne déclenchent pas un commutateur.

| Action | Où le service regarde |
| --- | --- |
| **Attendre la réinitialisation** | Le groupe d'origine après une réinitialisation |
| **Utiliser un compte non groupé** | Un compte sélectionné ou le choix de la stratégie Non groupée |
| **Utiliser un autre groupe** | Un groupe spécifique ou tous les groupes autorisant le partage |
| **Utilisez n'importe quel compte disponible** | Partage de groupes et de comptes non groupés |

Chaque source propose un candidat en utilisant sa propre stratégie. Si plusieurs candidats se qualifient, le groupe d’origine les compare par charge et par sa propre stratégie. Si vous avez nommé une seule source, la recherche reste dans ce choix même si elle n'est pas disponible. Vérifiez [Ce qui peut aller à un autre fournisseur](rotation.md) avant d'activer le partage.

## Paramètres avancés

Les nouveaux groupes commencent avec **Paramètres avancés** désactivé. Le partage, les tâches multiples et l'exécution parallèle sont autorisés. Le travail du groupe n'a pas de priorité. Les groupes enregistrés avant l'existence de ce commutateur conservent leurs restrictions avec les paramètres avancés activés. La désactivation applique les règles ordinaires. La réactiver restaure vos choix enregistrés.

![Le groupe de traduction permet le partage et les tâches parallèles et priorise ses propres demandes](../../product/vscode-groups-advanced-0928.png)

Vérifiez le groupe **Qui possède le compte**. Désactivez **Autoriser d'autres groupes à utiliser les comptes de ce groupe** pour arrêter d'offrir des membres à d'autres groupes. Lorsque le partage est activé, **Prioriser les tâches de ce groupe** donne la priorité au travail en attente du propriétaire. Les tâches en cours continuent.

| Autoriser plusieurs tâches sur un compte | Autoriser les tâches à s'exécuter en parallèle | Lorsque tous les membres admissibles sont occupés |
| --- | --- | --- |
| Off | Caché | Attendre un compte gratuit sans en attribuer un |
| On | Off | Mettre en file d'attente un compte spécifique jusqu'à ce qu'il soit libre |
| On | On | Démarrer une autre tâche si le quota et la capacité du service le permettent |

Les chats parallèles peuvent modifier les mêmes fichiers. Utilisez des dossiers de travail distincts ou exécutez les modifications associées en séquence. Le [Message queue](queue.md) contrôle les demandes dans un chat.

## Modifier ou supprimer

Déliez les conversations et les dossiers avant de supprimer un groupe. La confirmation de la suppression laisse les modifications non enregistrées dans d'autres groupes du formulaire. La suppression d'une connexion supprime également son compte du groupe. Les groupes vides conservent leurs paramètres et sont ignorés pendant [exportation](transfer.md).
