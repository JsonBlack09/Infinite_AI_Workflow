# Connections and models

Open **☰ → Open Settings → Connections → Add connection**. Decide what the model should see.

| Goal | Connection | Check |
| --- | --- | --- |
| Explain pasted code | Text chat | Sends the conversation without project tools |
| Find and fix a bug | Installed agent or [API profile](api.md) with tools | Working folder, model and permissions |
| Continue across quota limits | Two or more eligible accounts | Rotation permission and compatible tools on each |
| Work through a local ACP program | ACP agent | The executable is visible to the editor and signed in |

![Four connection types in VS Code](../../product/connections/vscode-add.png)

## Local models

1. Start Ollama or LM Studio, load a model and enable the API server.
2. Open **Local model**. The extension checks `http://127.0.0.1:11434/v1` for Ollama and `http://127.0.0.1:1234/v1` for LM Studio.
3. For a different port, choose **Other local server** and enter the base URL. Choose a discovered model or enter its exact ID.
4. For an empty list, test discovery from the extension host. For Ollama in PowerShell, run the following command.

```powershell
(Invoke-RestMethod 'http://127.0.0.1:11434/v1/models').data | Select-Object id
```

A list of IDs confirms catalog access. Send a short chat message to check inference. Substitute port `1234` for LM Studio.

## Editor models and cloud services

- **Find VS Code models** shows models the editor makes available. Check the provider extension and sign-in in the same profile.
- For **OpenRouter** or **Hugging Face**, sign in through the browser from a local VS Code window. If necessary, enter the public application ID under **Hugging Face · Advanced**.
- Under **Cloud provider**, search by name or domain. For a different address, set up a [custom API](api.md).

## Installed agents

For Codex or Claude Code, install the corresponding program. Select **Installed agent → Sign in**, complete login and verify the account status. In the local VS Code build, **Copy sign-in link** beside Codex sign-in lets you choose a browser on the same machine. Leave the editor open. Copying again returns the same link until completion, cancellation or expiry. Keep this link private.

ACP connects chat to an agent program. Sign in through the editor terminal. Google Antigravity uses `agy acp --login`, Mistral Vibe uses `vibe` and Kimi Code uses `kimi login`. The [executables for chat](reference.md) can differ from login commands. Restart the editor after PATH changes. The agent program controls its tools and permissions.

## Manage connections

Chat shows enabled connections. Star frequently used models. You can save the model and reasoning level separately for each supported agent. Leave these fields empty for provider defaults.

Pausing hides the connection and retains its credentials and history. Check the name before choosing **… → Delete account**. For a linked text connection you can return to chat-only mode while keeping the text connection. Review [project access](work.md) before working on files.
