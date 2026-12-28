# Provider capabilities in Infinite AI Workflow

[Connections](README.md#choose-a-connection)
replaces Accounts and Providers. For compatible API connections, **Permissions**
controls automatic rotation, project files and commands independently. Each
command requires confirmation. Existing text chats retain their history.

Choose a [Model API account](README.md#model-api-accounts) or a supported
command-line agent under **Settings → Connections**. With automatic switching
enabled, the next available account can continue the same task when a usage
limit is reached. For edits, check that each participating account has access
to the required tools.

## Model API profiles

The local service sends requests to the configured endpoint. Profiles start
in text mode. **Project files** lets a compatible model request
directory listings, file reads and edits. **Run commands** allows commands
with confirmation. Commands can also access files directly.
The provider receives the results. Only these built-in tools are available
to this adapter. Each profile has its own model, protocol and credentials.
Text connections stay outside rotation until you enable it in **Permissions**.

## CLI integrations

The installed CLI handles sign-in, plugin authorization and usage accounting.
The extension uses the provider's CLI protocol without controlling desktop apps.

| Capability | Codex host sessions | Claude Code host sessions | Notes |
| --- | --- | --- | --- |
| Coding tools and shell | Native | Native | Executed by the selected provider CLI under Infinite AI Workflow's permission mode. |
| Web search | Native when the selected Codex model/account exposes it | Native when Claude Code exposes it | Tool activity is streamed into the Infinite AI Workflow transcript. |
| MCP servers | Loaded from the selected Codex profile and project | Loaded from the selected Claude profile and project | Infinite AI Workflow forwards allow/deny policy instead of reimplementing the servers. |
| Skills and plugins | Loaded by Codex app-server | Loaded by Claude Code | Availability depends on the selected isolated provider profile. |
| Codex apps/connectors | Native through app-server when accessible to the signed-in account | Not applicable | Consequential app calls retain provider-native approval and are routed through Infinite AI Workflow's approval UI. |
| Image generation/view and subagents | Passed through when app-server emits them | Passed through as Claude tool events | Infinite AI Workflow renders the normalized lifecycle without owning the implementation. |
| Desktop browser/computer control | Not inherited from the ChatGPT/Codex desktop UI | Not inherited from Claude Desktop/Chrome | Use a provider-supported plugin/MCP integration. Infinite AI Workflow does not call private desktop IPC or copy browser credentials. |
| API computer use | Not enabled implicitly | Not enabled implicitly | The official APIs require an isolated browser/VM loop owned by the application. That is a separate product surface, not a free pass-through from a consumer subscription. |

Infinite AI Workflow intentionally does **not** label the last two rows as ready. OpenAI's
built-in browser is a ChatGPT desktop/web surface, and Claude Code computer use
is unavailable to the non-interactive `-p` sessions Infinite AI Workflow runs. Claude's
`--chrome` integration is also left off until Infinite AI Workflow has a provider-supported
way to relay every site and action approval in a non-interactive session.

Codex host runs use the documented `codex app-server` protocol, the same rich
client boundary intended for embedded products. Infinite AI Workflow starts app-server
with the selected `CODEX_HOME`, so authentication, accessible apps, installed
plugins, skills, MCP configuration, workspace policy, and usage stay associated
with that profile. Claude runs use the documented non-interactive Claude Code
CLI stream and its selected `CLAUDE_CONFIG_DIR`.

Provider account slots are intentionally isolated. A plugin or MCP server
installed only in the default profile is not silently copied into another
slot, because its configuration may contain account-specific OAuth state or
secrets. Install or configure the integration in each account slot that should
be allowed to use it.

## Using provider tools

There is no separate integrations screen in Infinite AI Workflow. Tools already available
to the selected provider profile are loaded with an ordinary host session. Ask
for them in the prompt. Infinite AI Workflow forwards slash-shaped text it does not own as
ordinary provider input, but interactive setup commands belong in the provider
CLI.

To configure an isolated account, expand it in **Settings → Connections** and
choose **Open CLI**. Use `/plugins` or `/mcp` in Codex and `/plugin` or `/mcp`
in Claude, then start a new Infinite AI Workflow session. Availability, installation,
OAuth, permissions, and secret storage remain provider-owned.

The local build after 0.9.24 shows [Codex app suggestions](README.md#mcp-requests-and-app-suggestions-in-codex)
outside the collapsed activity list. A card describes a suggestion at the
time of the call. It does not poll the account for changes. Connector IDs
in the supported format open a ChatGPT app page. Other suggestions link
to the directory. A missing icon falls back to the first character of the name.
In local builds after 0.9.24, Codex app-server can also return a self-contained
MCP App. **Open** loads the tool's UI in a sandboxed frame. The frame can
receive that call's input and result and request a height change. External
scripts, network requests, host actions and further tool calls are unavailable.
The resource and call data are stored with the local transcript. The client
limits this to 12 requests per turn, 1 MiB of HTML and 256 KiB of data per call.

In the local VS Code build, [account groups](README.md#account-groups)
control which accounts can take a task. An explicit model selection limits
the candidates. A [percentage budget](task-budgets.md) pins a task to one
account. Sharing an account between groups grants no additional tool access.

The [local VS Code checks](development/verification.md#локальная-сборка-с-расширенными-настройками-групп)
cover paged questions and dismissal with local test servers. Opening an
external MCP link and installing an app from a live catalog require separate
[checks](backlog/later.md).

## Safety invariants

- Subscription profiles clear ambient API-key overrides before launch so an
  unrelated environment variable cannot silently switch a run to metered API
  billing.
- Tool and MCP policy is passed to both Codex execution transports, including
  app-server; fallback behavior cannot widen the effective tool set.
- Connector actions that expose Accept/Decline choices remain blocked until
  the user answers Infinite AI Workflow's live approval card.
- Unsupported app-server requests fail closed. Infinite AI Workflow never returns an empty
  success for token refresh, attestation, or another operation it did not
  perform.
- Codex app-server [MCP requests](https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation)
  support flat forms and explicit HTTPS navigation. Responses belong to the
  pending request in the selected thread. The assistant cannot grant permissions
  through an answer. Autopilot skips these forms by cancelling. Unknown modes,
  including user verification challenges, cannot be approved. A server may
  repeat submitted data in its own response.
- Provider usage limits and existing task budgets remain authoritative.
  Enabling a tool does not enable credit purchases, extra usage, or automatic
  billing.

## Primary references

- [Codex App Server](https://learn.chatgpt.com/docs/app-server)
- [ChatGPT and Codex plugins](https://learn.chatgpt.com/docs/plugins)
- [ChatGPT built-in browser](https://learn.chatgpt.com/docs/browser)
- [ChatGPT Computer Use](https://learn.chatgpt.com/docs/computer-use)
- [Codex authentication](https://learn.chatgpt.com/docs/auth)
- [OpenAI MCP and connectors](https://developers.openai.com/api/docs/guides/tools-connectors-mcp)
- [OpenAI computer use safety](https://developers.openai.com/api/docs/guides/tools-computer-use)
- [Claude Code CLI reference](https://docs.anthropic.com/en/docs/claude-code/cli-usage)
- [Claude Code plugins](https://code.claude.com/docs/en/plugins)
- [Claude Code MCP](https://code.claude.com/docs/en/mcp)
- [Claude Code computer use](https://code.claude.com/docs/en/computer-use)
- [Claude authentication guidance for third-party tools](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account)
