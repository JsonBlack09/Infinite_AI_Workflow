# Custom API and permissions

Open **Settings → Connections → Add connection → Custom API**. For a known service, use **Cloud provider** and check the [catalog](../catalog.md). Verify the operator and domain before entering a key. The provider may charge for requests.

## Fill in the connection

1. Choose a recognizable label. Set the API format to match the server.
2. Enter the base URL with its version prefix. The extension adds the operation path. The table uses an example domain.
3. Enter the model ID or choose **Load provider models**. Put the key in the API key field. Keep credentials and query parameters out of the URL. Remote servers require HTTPS. Localhost can use HTTP without a key.
4. Save the connection and send a short message without private data. The first request checks model access. If model discovery fails, try the exact model ID manually.

In local build 0.9.26, enabling rotation or agent permissions reveals **Context window in tokens (optional)**. Use the full window documented by the model provider, from 1,024 to 10,000,000 tokens. Leave it blank if unknown. This setting helps the service [size conversation history](rotation.md#how-conversation-memory-works).

| Format | Base | Resulting path |
| --- | --- | --- |
| OpenAI Chat Completions | `https://example.com/v1` | `/v1/chat/completions` |
| OpenAI Responses | `https://example.com/v1` | `/v1/responses` |
| Anthropic Messages | `https://example.com/v1` | `/v1/messages` |

## Grant only the access you need

New connections start as text chat. Review **… → Permissions** on the connection. Older profiles can retain previous grants.

![A demo profile allows rotation and project files with commands disabled](../../product/connections/vscode-permissions.png)

| Permission | What changes |
| --- | --- |
| **Automatic rotation** | This profile can continue another account's task. Enable [switching](rotation.md) in the chat or group too |
| **Project files** | A model that supports tools can work with files within the chat's access level |
| **Run commands** | The provider can receive command output after individual approval. Commands can access files directly |

Start in read-only mode. Ask the agent to list the files in a sample folder and identify the README title. Compare the reply with the editor. With workspace write access it can create a file or replace a unique passage in a file it has read.

File tools require relative paths, existing directories and UTF-8 files up to 128 KiB. Hidden paths and symlinks are excluded. Commands run at the project root for up to 60 seconds with limited output. A turn allows up to 40 model requests and 80 tool calls. Each command requires confirmation even with full access.

After HTTP 429 the service uses the retry time if supplied. Switching skips API profiles that lack tools the task has already used. The provider can receive file contents, command output and [conversation context](rotation.md#what-the-next-agent-receives). Raw attachment contents are excluded from this API handoff. See [API errors](troubleshooting.md).
