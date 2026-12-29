# Quotas, budgets et statistiques

## Estimer le temps jusqu'à une pause

Ouvrez **Compte & utilisation** pour voir les quotas cinq heures et hebdomadaires restants et les heures de réinitialisation lorsque connues. Utilisez **Tous les comptes** pour les comparer. Les comptes prêts peuvent ne pas avoir encore de lectures. Les connexions répétées avec le même fournisseur et le même e-mail comptent une fois.

![Exemple de prévision et quotas restants de cinq heures et hebdomadaires](../../../media/marketplace-account-quota.png)

L'exemple estime 1 h 30 min sur ce compte seulement et 14 h 48 min jusqu'à la première pause avec commutation. Développez les prévisions pour le temps de reprise locale et la prochaine étape du travail. Les estimations changent avec l'utilisation.

La rotation peut croiser les fournisseurs. La prévision utilise les mesures du fournisseur actuel. **Mesure** a besoin d'au moins dix minutes de mesures actives et d'un changement de quota. Autorisez 15–30 minutes actives pour une estimation plus utile. L'attente d'un formulaire ne compte pas comme travail actif.

## Définir un budget de tâche

Ouvrez la jauge de budget près du champ de saisie. La cible couvre la tâche et les suivis. Les vérifications se produisent aux limites de réponse, donc une réponse peut se terminer sur la cible. Utilisez les contrôles du fournisseur pour limiter les frais réels.

| Mode | Quand l'utiliser |
| --- | --- |
| **Aucune limite** | Arrêtez manuellement. Les limites du fournisseur restent |
| Tokens | Suivez plusieurs tours et changements de compte. Le modèle API nécessite des comptes de jetons d'entrée et de sortie rapportés |
| Pourcentage hebdomadaire | Suivez les modifications sur un seul compte sans changer de compte |

Les objectifs de pourcentage sont disponibles pour Codex avec une connexion ChatGPT et une fenêtre de sept jours. La fenêtre de cinq heures ne peut pas être sélectionnée.

Commençant à 35% utilisé, un 5% supplémentaire signifie s'arrêter autour de 40% utilisé. Les autres chats sur ce compte peuvent déplacer la même lecture. Vérifiez le budget et la file d'attente avant de continuer.

## Lire les statistiques

Ouvrez le **☰ → Ouvrir les paramètres → Général**. Activez **Afficher les jetons dans la liste des chats** sous le sélecteur de langue. Cela s'applique à chaque conversation dans les espaces de travail du même profil VS Code. Après une mise à niveau, le premier espace de travail que vous ouvrez avec une préférence enregistrée fournit la valeur initiale.

Cliquez avec le bouton droit sur un nom de chat et choisissez **Statistiques**.

Pour plus de détails, choisissez un chat ou **Toute la chaîne de chats**. Inspectez les jetons d'entrée et de sortie, le temps d'agent, les messages, les appels d'outil et les fichiers modifiés, le cas échéant. Réduisez la chaîne pour le total ou développez-la pour comparer les parties.

- **—** signifie aucun rapport, **≥** un total partiel et **≈** le temps approximatif.
- L'entrée inclut déjà les jetons mis en cache. La sortie comprend les jetons de raisonnement. Évitez d'ajouter deux fois les sous-totaux.
- Les chats Codex plus anciens peuvent récupérer un rapport local correspondant sans requête de modèle. Si le profil et les rapports ont disparu, l'extension ne peut pas récupérer l'utilisation de la longueur de la conversation.

Essayez le [Exemple de trois-chat interactif](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics) pour comparer une partie et la tâche entière.
