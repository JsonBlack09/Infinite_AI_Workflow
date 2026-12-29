# File de messages

**File** sous le champ de saisie contrôle la livraison dans un chat. Ça commence. Votre choix survivra aux redémarrages et aux changements de compte.

| État | Enter ou Envoyer | Alt+Enter |
| --- | --- | --- |
| Chat inactif, liste vide | Commencez maintenant | Commencez maintenant |
| Travailler, Queue off | Clarifier la tâche en cours | Mettre en file d'attente la tâche suivante |
| Travail, Queue sur | Mettre en file d'attente la tâche suivante | Clarifier la tâche en cours |
| Chat inactif, liste en pause | Ajouter si Queue est activé, sinon commencer maintenant | Annuler cette action une fois |

**Shift+Enter** ajoute une ligne. La désactivation de la file d’attente modifie la manière dont les nouveaux messages sont envoyés et conserve la liste existante.

## Planifier les tâches dans l'ordre

Pendant que l'agent écrit une exportation, activez Queue. Envoyer « Test CSV champs contenant des virgules », puis « Mettre à jour l’exemple dans le guide ». Les deux apparaissent au-dessus du champ de saisie. Utilisez **Alt+Enter** pour une clarification immédiate comme « Conserver les noms de colonne actuels ».

- Réorganiser, modifier, envoyer ou supprimer des éléments dans la liste. **Annuler** est disponible pendant dix secondes après la dernière suppression.
- La modification d'une ligne détient la livraison automatique. **Enregistrer** ou Enter conserve les pièces jointes avec le texte révisé. **Annuler** ou Esc conserve l'original. Si vous avez fermé l'onglet en cours d'édition, cochez **Réouvrir l'éditeur** et **Annuler l'édition**.
- **Pause** tient la liste et **Reprendre** la relâche. **Arrêter** arrête également la course et le Pilote Automatique. **Continuer la tâche** reprend la tâche en cours. **Commencer la prochaine** démarre la première tâche en attente si rien ne la bloque.
- Si l'agent ne peut pas effectuer une mise à jour immédiate, choisissez **File** ou **Arrêter et envoyer**. Pour **Livraison non confirmée**, vérifiez si l'agent a reçu le message avant de le renvoyer. Il n'y a pas de réessai automatique.

## Pourquoi un message est-il toujours en attente ?

La tâche suivante attend la fin de la tâche actuelle. Vérifiez les questions ouvertes, les autorisations, la poursuite automatique, le budget et les pauses. Après un changement de compte, la tâche courante reprend en premier. Vérifiez **Messages récupérés** après une mise à niveau avant de choisir **Commencer la prochaine**.

Si vous changez de groupe ou sélectionnez un autre compte pendant une exécution, une tentative d'ajout d'un message à l'ancienne file d'attente le laisse dans le champ de saisie. Attendez que la tâche se termine et envoyez avec le nouveau choix, ou revenez en arrière et mettez le message en file d'attente.

| Ce que vous voyez | Ce qui attend |
| --- | --- |
| Message au-dessus du champ de saisie | La prochaine demande dans ce chat |
| **Attente d'un compte inactif** | Aucun compte n'a été attribué. Vérifier si plusieurs tâches sont autorisées |
| **En attente sur compte** et un nom | Assigner à un compte dont le groupe a l'exécution parallèle désactivée |
| **En attente de quota** | Nécessite un compte disponible ou une réinitialisation du quota |

[Paramètres avancés de groupe](groups.md) contrôler le travail simultané de différents chats. Pour les tâches dépendantes, conservez les demandes dans un chat et vérifiez leur ordre dans la liste.
