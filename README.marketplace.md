# OctoAI-Infinite

Run **Codex** and **Claude Code** in VS Code. Open a tab for each task,
group local sessions by project, search your history and review file changes.
When an account reaches its limit, **Auto-switch accounts** can continue the
task with the next available account.

By **JsonBlack Oleg Y.** · [MIT license](https://github.com/JsonBlack09/OctoAI-Infinite/blob/main/LICENSE)
· [По-русски](https://github.com/JsonBlack09/OctoAI-Infinite/blob/main/README.ru.md)

On an automatic switch, the next agent starts a fresh conversation in
that tab with the same working files. A local summary helps it continue
from the first unfinished step. If work never started, the full request is
retried. The sidebar lists earlier parts under
the current chat, newest first. Use **Open current chat** at the bottom of
an earlier part to jump back.

![A task continues from Codex to Claude in the OctoAI-Infinite workbench, with the same conversation and changed files](media/marketplace-workbench.png)

*The VS Code extension with an example task and accounts. Codex reaches its
limit and Claude continues the work in the same tab.*

## Use the accounts you already have

Connect your Claude and Codex accounts once, then put them in the order you
want OctoAI-Infinite to use. It tracks each account separately and skips accounts
that are at their limit.

- **In order** starts at the top of the list and wraps around on later switches.
- **Balance limits** (default for new chats) picks the available account with
  the highest percentage of weekly quota left. Ties follow your account order.
- **Wait for a reset.** If every account is at its limit, OctoAI-Infinite waits for
  the earliest known reset and resumes when access returns.
- **Return to your preferred provider.** Choose whether to switch back when
  it becomes available again.

Choose a strategy for each chat under **Auto-switch accounts** in the agent menu.
Choose **Auto** to apply that strategy from the first message, or pick a
specific starting account. Follow-up messages keep the current account.
One signed-in provider is enough to get started. Add more accounts or both
providers to give a task more places to continue.

![OctoAI-Infinite account settings showing separate Codex and Claude accounts, usage remaining, and active, ready, and limited states](media/marketplace-accounts.png)

*Example accounts in the extension’s VS Code settings panel. Each account has its own
sign-in, usage state, and place in the rotation.*

## One task, from the first request to the final diff

Each task keeps its conversation, files, and follow-up requests together.
The transcript shows where switches happened. When the work is ready, you can
review the changes in the same workbench.

- **Local chat titles.** Your first meaningful request names all parts of a
  chat. Use **Rename** or **Regenerate title** in the chat menu. Naming
  works entirely on your computer and uses no model quota.
- **Chat navigation.** Your request stays at the top of long replies.
  Move between requests with the arrows on the right. Click the counter
  to browse your messages and search lists of ten or more.
- **Markdown.** Read formatted tables, lists and code in live responses
  and saved chats. Copy a code block, a table or the full Markdown message.
- **Queue.** Send now with **Enter** or queue with **Alt+Enter**. Turn on
  **Queue** to swap these shortcuts while the agent works. Edit, reorder,
  pause or delete pending requests above the composer.
- **Questions.** Answer local Codex and Claude Code questions above the
  composer. Choose a suggested option or enter a custom reply.
- **Autopilot.** Handle questions and continue local tasks after replies.
  Choose a profile, edit prompts and set optional limits. Automatic turns
  consume provider quota and respect tool approvals.
- **Continuous work.** See how long you can work, the expected pause and the
  next stretch of work. Expand the confidence row to see local times, active
  chats, consumption rates and the range once enough history is available.
  The forecast updates as new accounts report quotas. Expand **At limit**
  in the account menu to see upcoming resets.
- **Drafts in each chat.** Switch conversations while composing or editing a
  message. Text and attachments stay in memory until you close or reload the
  view. If sending fails, recover the message in its original chat.
- **Any local folder.** Choose **Local** to start in an empty folder, a
  subfolder, or a checkout. Choosing another folder after a task starts opens
  a separate chat and leaves the current draft in place.
- **Changes you can review.** With write access to one local repository, the
  agent edits your checkout directly. Review uncommitted changes in the workbench.
- **Permissions you choose.** Choose Read only, Workspace, or Full access.
  Approve actions in the workbench when a run needs your permission.
- **Separate model choices.** Save a model and reasoning level for each provider
  so a switch uses the settings you want.
- **Task budgets.** Set a token target, or a percentage of weekly usage for
  Codex, to have a task wrap up near your target and pause.

## Get started

1. Install the **OctoAI-Infinite** VSIX (`Darklight.octoai-infinite`) for your
   platform and open a trusted workspace. If upgrading from 0.7.x, disable the
   old extension and restart VS Code when your tasks finish.
2. Install and sign into [Claude Code](https://code.claude.com/docs/en/setup),
   [Codex CLI](https://developers.openai.com/codex/cli), or both.
3. Open the OctoAI-Infinite icon in the Activity Bar, or run
   **OctoAI-Infinite: Open Chat** from the Command Palette.
4. Check your accounts and switching preferences in Settings, choose your
   permissions, and give the agent a task.

OctoAI-Infinite uses your existing provider access. Accounts you add have separate
credentials and session history. Codex reset credits are off by default, and
OctoAI-Infinite does not enable Claude paid extra usage.

[Documentation](https://github.com/JsonBlack09/OctoAI-Infinite#readme)
· [Report an issue](https://github.com/JsonBlack09/OctoAI-Infinite/issues)
· [Support](https://github.com/JsonBlack09/OctoAI-Infinite/blob/main/SUPPORT.md)
· [Source code](https://github.com/JsonBlack09/OctoAI-Infinite)
