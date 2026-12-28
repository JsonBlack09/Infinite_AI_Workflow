# Deux groupes avec des comptes 6 et 10

Deux groupes peuvent s'entraider sans passer par une étape de permission supplémentaire. Si **Paramètres avancés** est désactivé, le partage est déjà autorisé.

## Mettre en place un accès mutuel

Ouvrez chaque groupe sous **Paramètres → Groupes**. Vérifiez ces paramètres sur l'onglet **Rotation** et enregistrez chaque groupe.

| Cadre | Groupe A | Groupe B |
| --- | --- | --- |
| Membres | A1…A6 | B1…B10 |
| Auto-switching | Quota hebdomadaire le plus restant | Quota hebdomadaire le plus restant |
| Quand le groupe atteint ses limites | Utilisez n'importe quel compte disponible | Utilisez n'importe quel compte disponible |
| Paramètres avancés | Off | Off |

Sélectionnez **A** dans le chat. Supposez que tous les membres sont connectés, prennent en charge les outils dont la tâche a besoin et sont les seuls comptes disponibles. Désactivez le budget hebdomadaire en pourcentage.

1. Tant que A a un membre admissible avec quota, A utilise ses propres comptes. Plus de quota dans B seul ne déclenchera pas un commutateur.
2. Une fois que les six comptes atteignent leurs limites, B offre un membre. Parmi les comptes également occupés avec des relevés, B choisit le pourcentage le plus élevé de quota hebdomadaire restant.
3. Même si les dix membres sont occupés, un membre approprié de B avec quota peut commencer une autre tâche en parallèle, sous réserve de la capacité de service.
4. Si le quota de A est réinitialisé en milieu de tâche, la tâche en cours reste avec B. La prochaine requête peut retourner à A. Cela fonctionne dans les deux sens.

**Exemple de travail.** Avec une charge égale et aucune lecture hebdomadaire, un serveur de test a renvoyé HTTP 429 pour chaque membre du groupe d'origine. A1 → … → A6 → B1 · B1 → … → B10 → A1. La commande réelle varie selon la disponibilité, la charge et les lectures de quota.

## Changer une direction

L'action à la limite contrôle où le travail de ce groupe peut aller. Le partage détermine si d'autres groupes peuvent utiliser les membres de ce groupe.

| Changement par rapport à la configuration initiale | A peut-il utiliser B ? | B peut-il utiliser A ? |
| --- | --- | --- |
| Conserver les paramètres initiaux | Oui | Oui |
| Définir B à **Attendre la réinitialisation** | Oui | Non |
| Activer les paramètres avancés dans B et désactiver le partage là-bas | Non | Oui |
| Définissez les deux sur **Attendre la réinitialisation** | Non | Non |

Ce tableau suppose une stratégie active dans les deux groupes. Choisir **Désactivé** sous **Auto-switching** dans B empêche B de proposer un candidat et de passer automatiquement à A.

## Limiter la portée

- **Seulement A et B.** L'option générale peut inclure un futur troisième groupe ou des comptes non regroupés. Définissez **Utiliser un autre groupe** dans chacun et choisissez l'autre par son nom.
- **Seulement le travail de ce groupe.** Sélectionnez **Attendre la réinitialisation** et désactivez le partage dans les paramètres avancés. Attribuez ce groupe spécifique au chat. **Auto** a une portée plus large.
- **Partagez, une tâche à la fois.** Dans le groupe propriétaire, autorisez plusieurs tâches et désactivez l'option imbriquée parallèle. Désactivez les deux si vous souhaitez également éviter d'assigner une tâche en attente à un compte particulier.

## Si le chat est en attente

Vérifiez [Sélection de compte](groups.md) et [Queue status](queue.md). Un compte occupé, une connexion échouée et des autorisations d'outil manquantes sont des problèmes distincts. Si tous les quotas admissibles sont épuisés, cochez [Résumé automatique](rotation.md). Un résumé de votre travail peut atteindre un autre fournisseur.
