# Rotation et continuité des tâches

Lorsqu'un compte atteint sa limite, l'extension choisit automatiquement le prochain compte disponible du même fournisseur ou d'un autre fournisseur et continue la même tâche dans le même onglet. Cela nécessite que la rotation soit activée et qu'une destination éligible soit définie.

## Activer la commutation automatique

1. Ouvrez le **Paramètres → Connexions**. Connectez-vous à au moins deux comptes admissibles. Pour les profils API activez **Rotation automatique** et accordez les outils nécessaires à la tâche.
2. Ouvrez **Paramètres → Groupes** et [Ajouter les comptes à un groupe](groups.md). Sous **Rotation**, choisissez une stratégie et décidez ce qui se passe à la limite. Enregistrez le groupe.
3. Dans le sélecteur de compte, cliquez sur le nom du groupe pour utiliser ses membres en premier. Utilisez l'icône à côté du nom pour changer la stratégie. **Désactivé** désactive la commutation.
4. Vérifiez le [budget](usage.md). Une cible de token permet le basculement. Un budget hebdomadaire en pourcentage épingle la tâche à un compte.

## Comparer les stratégies

Le premier compte est à sa limite. Le second a 40% quota hebdomadaire restant et le troisième a 75%. Les deux sont inactifs et soutiennent la tâche.

| Stratégie | Prochain compte |
| --- | --- |
| **Dans l’ordre** | Le deuxième compte. La sélection se déplace à la fin de la liste |
| **Quota hebdomadaire le plus restant** | Le troisième compte. C'est la valeur par défaut pour les nouveaux chats. Les liens suivent l'ordre de la liste |

Les comptes sans lectures hebdomadaires se classent derrière les comptes mesurés. En l'absence de lectures, l'ordre de liste s'applique. Les suivis et les changements de stratégie maintiennent le compte courant. Sélectionnez **Auto** à nouveau pour choisir à nouveau. Avec le basculement désactivé, **Auto** commence avec le premier compte disponible et reste là.

## Lorsque la dernière réponse a épuisé le quota

Envoyez le suivi dans le même chat. Un compte admissible prend la relève. Sinon, **En attente de quota** apparaît à côté du message en attente. Évitez de l'envoyer deux fois. Lorsque la reprise automatique est activée, le service attend la réinitialisation connue la plus tôt. Sans temps de réinitialisation, l'intervalle de réessai par défaut est de dix minutes. Dans VS Code cochez `octoaiInfinite.autoResumeOnLimitReset`.

Développez **À la limite** pour les temps de réinitialisation. Si le quota est disponible, cochez [Accès à l'outil](api.md) et [Comptes occupés](queue.md). Les quotas et les frais du fournisseur s'appliquent toujours.

## Ce que reçoit le prochain agent

Si le travail n'a jamais commencé, la requête complète peut être réessayée. Lors de la reprise du travail que vous avez autorisé, l'agent est invité à vérifier le résultat d'une action interrompue avant de la réessayer. Le dossier de travail et les modifications enregistrées restent en place. Le travail en file d'attente attend la tâche en cours.

Le compte suivant peut recevoir vos messages récents, réponses, décisions, chemins de fichiers, code et résultats de vérification. Le service exclut les journaux bruts des terminaux et les champs de formulaire marqués comme secrets.

**Avant d'activer la rotation**, assurez-vous que chaque fournisseur potentiel peut recevoir cette information. Le destinataire peut obtenir la conversation entière, y compris le code et les données collés dans les messages ordinaires. Pour vérifier le contexte vous-même avant d'envoyer, utilisez [Nouveau chat avec le contexte](history.md).

## Comment fonctionne la mémoire de conversation

Les modifications apportées au compte préservent les discussions avant que vous assigniez un travail. Par exemple, l'assistant suggère deux méthodes de regroupement. Vous répondez « le second » et demandez pourquoi. Les deux options, votre réponse et la question voyagent ensemble. L'assistant est invité à répondre à la question. Pour agir sur une proposition, votre accord est nécessaire.

- **Échanges récents.** L'extension lit les messages publics dans l'ordre de la branche sélectionnée, y compris les réponses des assistants et les réponses publiques aux formulaires. Une courte conversation voyage en plein. Une pause antérieure peut apparaître à sa place d'origine avant une demande ultérieure de reprise.
- **Historique** Après une réponse dans une longue conversation, la même connexion peut résumer les alternatives, les raisons, les décisions et les corrections. Cette requête en arrière-plan séparée consomme des jetons. L'extension stocke le résumé et son dernier message couvert localement. La prochaine mise à jour utilise ce résumé et les échanges ultérieurs.
- **État de travail.** Lorsque les outils sont exécutés, les appels récents incluent leur nom et s'ils ont réussi, échoué ou ont un résultat inconnu. Les modifications de fichiers et les étapes inachevées apparaissent séparément. Une discussion sans actions n'a pas de section de travail.

**Ce qui se passe à un commutateur**

Une question reste une question. Un court « do it » suit la proposition à laquelle il fait référence. Les questions de formulaire public gardent leurs options dans l'ordre. L'extension attend que vous répondiez à un formulaire ouvert. Si une limite est atteinte après une réponse finale confirmée, le service attend le message suivant. Le travail interrompu reste interrompu. Utilisez le bouton d'arrêt pour arrêter le travail de manière fiable. Le modèle interprète les instructions de forme libre.

Si une limite interrompt le travail, l'agent suivant reçoit des informations sur les opérations précédentes. Vérifiez un résultat incertain avant de répéter l'opération. Les messages historiques et les résumés ne suffisent pas à autoriser des actions.

**Combien de temps**

Le service estime la taille du texte et permet jusqu'à 60% de la fenêtre contextuelle du destinataire pour l'historique et la demande. Cela laisse de la place pour les instructions, les outils et la réponse. Vous pouvez spécifier la fenêtre pour un [Custom API](api.md). Les fenêtres inconnues sont par défaut estimées à 8,192 pour API et les modèles locaux ou 32,768 pour les autres connexions. Changer le modèle après avoir ouvert un brouillon peut raccourcir à nouveau le texte plus ancien. La requête à la fin reste intacte.

A une limite soudaine, le service utilise le résumé sauvegardé et autant d'échanges ultérieurs que nécessaire. Sans résumé, il privilégie les échanges récents. Un message très long peut être raccourci jusqu'à sa fin. Consultez les détails importants dans [Nouveau chat](history.md). L'ouvrir n'appelle pas le modèle.

Le service demande un résumé entre les réponses dans une session d'hôte local. Avec un budget token, il vérifie l’allocation restante et enregistre l’utilisation signalée par le fournisseur. Les limites hebdomadaires de pourcentage, les plafonds monétaires et les temps d'exécution isolés désactivent cette demande en arrière-plan. Le service ne change pas de compte pour préparer un résumé.
