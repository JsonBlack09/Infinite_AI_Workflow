# Pilote automatique

Le pilote automatique envoie des instructions au modèle sélectionné selon vos règles. Il n'utilise aucun modèle supplémentaire. Les exécutions automatiques consomment le quota du fournisseur.

## Essayez une course supervisée

1. Ouvrez l'engrenage à côté de **Pilote automatique** dans un nouveau chat local. Ça commence. Utilisez **?** pour des exemples.
2. Choisissez un profil avant de modifier les invites. **Questions seulement** répond aux formulaires. **Autonome** continue également la tâche. **Nuit** arrête les nouvelles exécutions à l'heure locale suivante 08:00.
3. Gardez les demandes d'autorisation définies pour vous demander. Pour un premier test, autorisez deux exécutions automatiques et choisissez d'attendre lorsque vous avez besoin d'aide. Examinez l'instruction envoyée au lieu de votre réponse. Par exemple, « Utiliser le format déjà dans ce projet. Arrêtez-vous si vous avez besoin d’accéder à un système externe. »
4. **Enregistrer** laisse la position actuelle de l'interrupteur inchangée. **Enregistrer et activer** l'active pour ce chat. Si la réponse est déjà complète, choisissez **Continuer maintenant**. Un compteur de **1 / 2** signifie un essai automatique utilisé sur deux.

## Trois décisions indépendantes

| Paramètre | Effet |
| --- | --- |
| Les réponses automatiques | Envoie votre instruction pour les formulaires ouverts et nouveaux. Les questions de texte ordinaire restent dans le chat |
| Demandes d'autorisation | Attendre votre intervention, autoriser certaines opérations vérifiables ou refuser des demandes |
| Poursuite automatique | Envoyer un autre message après une réponse lorsque la condition choisie est remplie |

Les actions sélectionnées peuvent couvrir des lectures ou des modifications ponctuelles de fichiers de projet existants avec des chemins vérifiables. Les commandes, les chemins cachés, les liens et les privilèges supplémentaires ont besoin de votre décision. La règle s'applique également aux demandes en attente. L'agent conserve les actions déjà autorisées par le chat.

## Quand un autre tour commence

- **Smart** considère `CONTINUE` et les étapes de plan inachevé.
- **Jusqu'à ce que fait** continue jusqu'à `DONE`. Des signaux manquants peuvent déclencher d'autres demandes.
- **Après chaque réponse** peut continuer même après `DONE`. Une tâche en file d'attente prend la priorité lorsque la tâche en cours se termine.
- Pour `BLOCKED`, choisissez d'envoyer des instructions pour essayer une autre approche ou d'attendre votre réponse. Pendant l'attente, Enter livre votre réponse immédiatement.

Le délai de continuation par défaut est de dix secondes. Les réponses de formulaire contournent le délai. La protection de répétition vérifie les modifications de fichiers, les résultats de commande, les étapes de planification et le texte de réponse. Il peut demander une approche différente et arrêter les tentatives consécutives sans progrès.

## Arrêter une course

Définissez une limite de course totale, un temps d'arrêt ou un [budget](usage.md). Une réponse déjà en cours peut prendre fin après la date limite. Gardez l'éditeur et le service en cours d'exécution. Windows peut empêcher le sommeil automatique pendant le travail. La mise en veille manuelle ou la fermeture du couvercle peuvent interrompre le travail. Le redémarrage VS Code arrête les ACP courses automatiques.

Désactivez le commutateur pour laisser la réponse actuelle se terminer. **Arrêter** interrompt le travail, désactive le Pilote automatique et met en pause la file d'attente. Les profils enregistrés peuvent être réutilisés dans d'autres conversations de cet espace de travail. Ne pas inclure les secrets dans les invites, car ils sont envoyés au fournisseur lorsqu'une règle est déclenchée.
