# Rotation and task continuity

When an account reaches its limit, the extension automatically chooses the next available account from the same or another provider and continues the same task in the same tab. This requires rotation to be enabled and an eligible destination.

## Enable automatic switching

1. Open **Settings → Connections**. Sign in to at least two eligible accounts. For API profiles enable **Automatic rotation** and grant the tools needed for the task.
2. Open **Settings → Groups** and [add the accounts to a group](groups.md). Under **Rotation**, choose a strategy and decide what happens at the limit. Save the group.
3. In the account picker, click the group name to use its members first. Use the icon beside the name to change the strategy. **Off** disables switching.
4. Check the [budget](usage.md). A token target permits switching. A weekly percentage budget pins the task to one account.

## Compare strategies

The first account is at its limit. The second has 40% weekly quota left and the third has 75%. Both are idle and support the task.

| Strategy | Next account |
| --- | --- |
| **In order** | The second account. Selection wraps at the end of the list |
| **Most weekly quota left** | The third account. This is the default for new chats. Ties follow list order |

Accounts without weekly readings rank behind measured ones. With no readings, list order applies. Follow-ups and strategy changes keep the current account. Select **Auto** again to choose afresh. With switching disabled, **Auto** starts with the first available account and stays there.

## When the last reply used up the quota

Send the follow-up in the same chat. An eligible account takes over. Otherwise **Waiting for quota** appears alongside the pending message. Avoid sending it twice. With automatic resume on, the service waits for the earliest known reset. With no reset time, the default retry interval is ten minutes. In VS Code check `octoaiInfinite.autoResumeOnLimitReset`.

Expand **At limit** for reset times. If quota is available, check [tool access](api.md) and [busy accounts](queue.md). Provider quotas and charges still apply.

## What the next agent receives

If work never started, the full request can be retried. When resuming work you authorized, the agent is asked to check the outcome of an interrupted action before retrying it. The working folder and saved edits stay in place. Queued work waits for the current task.

The next account can receive your recent messages, answers, decisions, file paths, code and check results. The service excludes raw terminal logs and form fields marked secret.

**Before enabling rotation**, make sure every potential provider can receive that information. The recipient may get the entire conversation, including code and data pasted into ordinary messages. To review context yourself before sending, use [New chat with context](history.md).

## How conversation memory works

Account changes preserve discussions before you assign any work. For example, the assistant suggests two grouping methods. You reply “the second one” and ask why. Both options, your reply and the question travel together. The assistant is asked to answer the question. Acting on a proposal requires your agreement.

- **Recent exchanges.** The extension reads public messages in order along the selected branch, including assistant replies and public answers to forms. A short conversation travels in full. An earlier pause may appear in its original place before a later request to resume.
- **Earlier discussion.** After a reply in a long conversation the same connection can summarize alternatives, reasons, decisions and corrections. This separate background request consumes tokens. The extension stores the summary and its last covered message locally. The next update uses that summary and subsequent exchanges.
- **Work state.** When tools ran, recent calls include their names and whether they succeeded, failed or have an unknown outcome. File changes and unfinished steps appear separately. A discussion without actions has no work section.

**What happens at a switch**

A question stays a question. A short “do it” follows the proposal it refers to. Public form questions keep their options in order. The extension waits for you to answer an open form. If a limit arrives after a confirmed final answer, the service waits for the next message. Paused work stays paused. Use the stop button to reliably halt work. The model interprets free-form instructions.

If a limit interrupts work, the next agent receives information about previous operations. Check an uncertain outcome before repeating the operation. Historical messages and summaries alone do not authorize actions.

**How much fits**

The service estimates text size and allows up to 60% of the recipient's context window for history and the request. This leaves space for instructions, tools and the reply. You can specify the window for a [custom API](api.md). Unknown windows default to an estimate of 8,192 tokens for API and local models or 32,768 for other connections. Changing the model after opening a draft may shorten older text again. The request at the end stays intact.

At a sudden limit the service uses the saved summary and as many subsequent exchanges as fit. Without a summary it favors recent exchanges. A very long message may be shortened to its ending. Review important details in the [new chat draft](history.md). Opening it does not call the model.

The service requests a summary between replies in a local host session. With a token budget, it checks the remaining allowance and records usage reported by the provider. Weekly percentage limits, monetary caps and isolated runtimes disable this background request. The service does not switch accounts to prepare a summary.
