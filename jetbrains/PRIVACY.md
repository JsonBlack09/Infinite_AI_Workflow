# Infinite AI Workflow for JetBrains IDEs — Privacy Policy

Updated 25 December 2026 · Publisher: Darklight (JsonBlack Oleg Y.)

This policy covers the JetBrains plugin and its bundled local service.
You choose which models, accounts and tools to connect. The plugin does
not send a copy of your chats or source code to the publisher for analytics.
**A local project can still send data to a remote service.** Check the
endpoint, permissions and accounts before starting a task.

## What stays on your computer

The plugin stores project settings, your license selection, chat history,
queued requests, file references, tool results and provider session IDs so
you can resume work. These records may contain code or other sensitive
information. Each project has a separate directory under
`infinite-ai-workflow` in the IDE configuration directory. Local files
and databases are accessible to software running with your account's permissions.

To select accounts and estimate time left, the service uses account labels,
sign-in identifiers such as email, plan, model, quota and reset information.
It keeps up to 14 days of usage samples for forecasts. That limit applies
only to forecast history. Saved conversations persist until removed.

Starting with 0.9.23, Statistics can read the end of the matching local
Codex session log to fill gaps in token counts. The log may contain private
messages. The service extracts the counters locally without importing the
transcript or sending it to the publisher.

The plugin uses JetBrains Password Safe for saved API keys and provider
login tokens for text chats. The IDE's Password Safe settings determine
how those credentials persist. Agent CLIs can use an existing system
sign-in or a separate local profile. Saved Claude setup tokens use the
operating system credential vault. Keep secrets out of messages, attachments,
repository files and tool output.

An API agent profile under **Settings → Connections** stores the
endpoint, protocol, model and key in the operating system credential vault.
The host and model may appear in account settings. The service sends the
request and a bounded task summary to the chosen endpoint during rotation.
The summary can include code or filenames. With **Project files** enabled, the chosen provider receives requested
directory listings and file contents. **Run commands** can grant access to
files independently and sends command output to the provider. Each API command
requires confirmation, even with full access. The local transcript can include
file names and command arguments. New API connections start in manual text mode.
Removing the agent profile removes its vault entry. Returning to text only
retains the original text connection and its key in Password Safe.

## When data leaves your computer

- **Support the author.** Choosing this item in the chat menu opens the
  Tribute page in your browser. Displaying the menu uses a bundled image.

- **Connecting a provider.** Sign-in, discovery, model lists and quota
  checks can contact the provider or configured server, including before
  you send a message. The service receives connection details such as your
  IP address and any credentials required for the request.
- **Text chat.** Your chosen endpoint receives your messages and conversation
  context to generate replies. A local server can forward requests elsewhere
  depending on its own configuration.
- **Coding agents.** The selected CLI can read files, run commands and
  send prompts, attachments, source, paths and tool output to its provider
  within the permissions you give it. Enabled tools, connectors and Git
  operations may contact additional services. Automatic follow-ups can
  make further requests while you are away.
- **Account rotation.** When a limit is reached, the next account may
  belong to a different provider. A fresh session can receive the original
  request and attachments, recent instructions and replies, decisions,
  changed file names and test results. The plugin builds a limited summary
  locally. It excludes raw terminal logs and answers marked secret, but
  ordinary text can still contain private information. The next agent
  can work with the same files. Disable **Auto-switch accounts** and check
  your fallback settings if the task must stay with one provider.

Providers, connected services and any servers you operate have their own
logging, retention and processing rules. Review those terms before sharing
data. The plugin publisher cannot remove copies held by another service.

## Removing data

1. Stop running tasks and remove unwanted conversations in **Session Manager**.
   Review earlier parts of a task and any exported files separately.
2. Use **Remove connection** to remove a saved text connection and its key.
   In **Settings → Connections**, use **Remove account** to remove a saved
   agent profile. Existing conversations remain available. A shared system
   CLI sign-in remains signed in. Revoke access at the provider if needed.
3. For a full local project reset, remove connections and profiles first,
   close the IDE and identify the correct project directory under
   `infinite-ai-workflow`. Its name is the SHA-256 digest of the project's
   absolute base path as reported by the IDE, encoded in UTF-8. Back up
   anything you need before deleting that directory. Other projects,
   source files, Git history, backups and external services are separate.

## Support and privacy questions

The [Marketplace vendor contact](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow)
and [project maintainer](https://github.com/JsonBlack09) are the contacts for
privacy questions and requests about information you have shared with the
publisher. Identify the relevant interaction without sending credentials
or private code. Information you submit for support or licensing is used
to respond to your request. GitHub issues and discussions are public and
may remain visible after a request is closed. For sensitive reports use
the [private reporting guidance](../.github/SECURITY.md).

JetBrains operates Marketplace. GitHub hosts the project. Voluntary
contributions are processed by the donation service you open separately.
The plugin does not collect payment card details.
