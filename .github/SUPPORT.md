# Support

Use the [Infinite AI Workflow issue tracker](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues)
for reproducible bugs and feature requests. Choose the matching issue template
when one is available.

## Before opening an issue

1. Update Infinite AI Workflow and reload VS Code with **Developer: Reload Window**.
2. Confirm the workspace is trusted and that the required agent CLI is
   installed and available on `PATH`.
3. Open **View → Output**, select **Infinite AI Workflow**, and copy the relevant error
   and daemon startup lines.
4. Retry once and note whether the problem affects a new session, an existing
   session, or only a particular workspace.

If the daemon cannot be found during development, build and copy the matching
target binary or set `octoaiInfinite.daemonPath`. Release builds include a daemon.

## Include in a report

- Infinite AI Workflow version and installation source.
- VS Code version, operating system, CPU architecture, and extension host
  type.
- Workspace type: local, SSH, WSL, Dev Container, or Codespaces.
- Agent CLI names and versions, plus the selected model if relevant.
- Exact steps to reproduce, expected behavior, and actual behavior.
- Relevant Infinite AI Workflow output with secrets and private code removed.

Do not attach API keys, access tokens, private repository contents, full
environment dumps, or unredacted agent transcripts. For a suspected security
issue, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.
