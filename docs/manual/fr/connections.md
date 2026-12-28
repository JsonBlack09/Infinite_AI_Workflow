# Connexions et modèles

Ouvrez le **☰ → Ouvrir les paramètres → Connexions → Ajouter une connexion**. Décidez ce que le modèle doit voir.

| Objectif | Connexion | Vérifiez |
| --- | --- | --- |
| Expliquer le code collé | Text chat | Envoie la conversation sans outils de projet |
| Trouver et corriger un bogue | Agent installé ou [Profil de API](api.md) avec outils | Dossier de travail, modèle et permissions |
| Continuer au-delà des limites du quota | Deux comptes admissibles ou plus | Permission de rotation et outils compatibles sur chaque |
| Travailler à travers un programme local ACP | ACP agent | L'exécutable est visible par l'éditeur et est signé |

![Quatre types de connexion dans VS Code](../../product/connections/vscode-add.png)

## Modèles locaux

1. Démarrez Ollama ou LM Studio, chargez un modèle et activez le serveur API.
2. Ouvrez le **Modèle local**. L'extension vérifie `http://127.0.0.1:11434/v1` pour Ollama et `http://127.0.0.1:1234/v1` pour LM Studio.
3. Pour un port différent, choisissez **Autre serveur local** et entrez la base URL. Choisissez un modèle découvert ou entrez son ID exact.
4. Pour une liste vide, testez la découverte à partir de l'hôte d'extension. Pour Ollama dans PowerShell, exécutez la commande suivante.

```powershell
(Invoke-RestMethod 'http://127.0.0.1:11434/v1/models').data | Select-Object id
```

Une liste d'ID confirme l'accès au catalogue. Envoyez un court message de chat pour vérifier l'inférence. Port de remplacement `1234` pour LM Studio.

## Modèles d'éditeur et services cloud

- **Trouver VS Code modèles** montre les modèles que l'éditeur met à disposition. Vérifiez l'extension du fournisseur et connectez-vous dans le même profil.
- Pour **OpenRouter** ou **Étreindre le visage**, connectez-vous via le navigateur depuis une fenêtre locale VS Code. Si nécessaire, saisissez l'ID de l'application publique sous **Hugging Face · Astuces avancées**.
- Sous **Fournisseur cloud**, recherchez par nom ou domaine. Pour une adresse différente, configurez un [Custom API](api.md).

## Agents installés

Pour Codex ou Claude Code, installez le programme correspondant. Sélectionnez **Agent installé → Se connecter**, complétez la connexion et vérifiez l'état du compte. Dans VS Code, **Copier le lien de connexion** à côté de Codex vous permet de choisir un navigateur sur la même machine. Laissez l'éditeur ouvert. Copier à nouveau renvoie le même lien jusqu'à l'achèvement, l'annulation ou l'expiration. Gardez ce lien privé.

ACP connecte le chat à un programme d'agent. Connectez-vous via le terminal de l'éditeur. Google Antigravity utilise `agy acp --login`, Mistral Vibe utilise `vibe` et Kimi Code utilise `kimi login`. Le [Exécutables pour chat](reference.md) peut différer des commandes de connexion. Redémarrez l'éditeur après les changements de PATH. Le programme agent contrôle ses outils et autorisations.

## Gérer les connexions

Chat affiche les connexions activées. Modèles fréquemment utilisés. Vous pouvez enregistrer le modèle et le niveau de raisonnement séparément pour chaque agent pris en charge. Laissez ces champs vides pour les valeurs par défaut du fournisseur.

La mise en pause masque la connexion et conserve ses informations d'identification et son historique. Vérifiez le nom avant de choisir **… → Supprimer le compte**. Pour une connexion texte liée, vous pouvez revenir au mode chat uniquement tout en conservant la connexion texte. Vérifiez [Accès au projet](work.md) avant de travailler sur les fichiers.
