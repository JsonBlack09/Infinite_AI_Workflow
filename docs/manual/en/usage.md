# Quotas, budgets and statistics

## Estimate time until a pause

Open **Account & usage** to see remaining five-hour and weekly quotas and reset times when known. Use **All accounts** to compare them. Ready accounts may have no readings yet. Repeated sign-ins with the same provider and email count once.

![Example forecast and remaining five-hour and weekly quotas](../../../media/marketplace-account-quota.png)

The example estimates 1 h 30 min on this account alone and 14 h 48 min until the first pause with switching. Expand the forecast for local resume time and the next stretch of work. Estimates change with usage.

Rotation can cross providers. The forecast uses measurements from the current provider. **Measuring** needs at least ten minutes of active measurements and a quota change. Allow 15–30 active minutes for a more useful estimate. Waiting for a form doesn't count as active work.

## Set a task budget

Open the budget gauge near the composer. The target covers the task and follow-ups. Checks occur at response boundaries, so a response may finish over target. Use provider controls to limit actual charges.

| Mode | When to use it |
| --- | --- |
| **No limit** | Stop manually. Provider limits remain |
| Tokens | Track multiple turns and account switches. Model API requires reported input and output token counts |
| Weekly percentage | Track changes on a single account without switching |

Percentage targets are available for Codex with ChatGPT sign-in and a reported seven-day window. The five-hour window cannot be selected.

Starting at 35% used, an extra 5% means pausing around 40% used. Other chats on that account can move the same reading. Check the budget and queue before continuing.

## Read the statistics

Open **☰ → Open Settings → General**. Turn on **Show tokens in the chat list** below the language selector. This applies to every chat across workspaces in the same VS Code profile. After an upgrade, the first workspace you open with a saved preference supplies the initial value.

Right-click a chat name and choose **Statistics**.

For details, pick one chat or **Entire chat chain**. Inspect input and output tokens, agent time, messages, tool calls and changed files where available. Collapse the chain for the total or expand it to compare parts.

- **—** means no report, **≥** a partial total and **≈** approximate time.
- Input already includes cached tokens. Output includes reasoning tokens. Avoid adding subtotals twice.
- Older Codex chats can recover a matching local report without a model request. If the profile and reports are gone, the extension cannot recover usage from conversation length.

Try the [interactive three-chat example](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics) to compare one part and the whole task.
