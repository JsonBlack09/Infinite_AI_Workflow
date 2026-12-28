# Graceful session task budgets

Infinite AI Workflow task budgets are response-boundary targets for one session. They are
designed to help an agent finish the highest-value work and leave a useful
handoff, not to stop a provider at an exact token. The provider can finish one
in-flight response after the target is crossed.

## Reading chat statistics

The budget follows a task across account switches. **⋯ → Statistics**
groups usage by turn ID for each chat. **Entire chat chain** adds those
chat totals once across the visible history. Missing reports appear as
a dash and partial totals carry **≥**. A chat with no budget can still
show usage when the provider reports it. Text chats read counts stored
on replies since 0.9.22. Statistics never estimate tokens from text length.

Starting with 0.9.23, live Codex app-server usage updates feed the ledger.
For chats with missing entries, Statistics can use a matching local Codex
session total once if the session belongs to one chat. This read-only
fallback leaves the ledger, budget and quota history unchanged. Cached input
is included in input tokens. Reasoning is included in output tokens.

## Available modes

| Execution path | Token target | Percentage windows |
| --- | --- | --- |
| Claude Code on Host | Yes | No |
| Codex on Host with ChatGPT authentication and a reported 7-day window | Yes | 7-day |
| Codex on Host with API-key authentication | Yes | No |
| Model API profile on Host (since 0.9.18) | Requires reported input and output token counts | No |
| Docker Sandbox, local models, or cloud handoff | No in v1 | No |

Existing sessions continue with **No limit**. A budget applies to the whole
session, including follow-up turns and hosted provider changes. Token usage
includes provider-reported input, cached-input, and output tokens. Duplicate
and cumulative provider reports are reconciled before they are stored.

## Percentage windows

For Codex, the v1 composer exposes the reliably reported 7-day account window.
Codex's provider-owned five-hour limits are not selectable in this mode.

Claude Code's official statusline can expose subscription windows for eligible
Claude.ai subscribers after a response, but that data is a separate optional
statusline channel rather than a dependable headless host contract. Infinite AI Workflow
therefore does not offer Claude percentage budgets; Claude token targets remain
available.

## Weekly percentage meaning

`5%` means “allow this session to increase the account's current 7-day usage
by approximately five percentage points.” It does not mean “stop when the
account reaches five percent.” The account window is provider-level, so other
Codex activity on the same account can make a session stop early.
This includes work from another chat running in parallel on that account
in a [local VS Code group](README.md#account-groups). A percentage budget
keeps the task on one account even if the group allows switching.

Codex must report a usable 7-day quota window before a weekly-budgeted prompt
is sent. If that telemetry is missing or malformed, Infinite AI Workflow fails closed and
pauses the session. A rolling window can decrease as older usage expires; that
does not restore budget already consumed by the session.

## Graceful closeout

Budgeted runs receive private launch guidance to prioritize valuable work and
reserve capacity for validation and a concise status summary. Infinite AI Workflow sends
one private progress reminder at 50% and begins closeout with 15% remaining.
For token targets, the closeout reserve is clamped to 4,000–20,000 tokens.
For Codex weekly targets, it is 15% of the selected allocation.

Closeout asks the agent to stop starting substantive work, safely finish the
operation already in flight, run only the highest-value validation that fits,
and report completed work, remaining work, blockers, and workspace state. When
the target is reached, Infinite AI Workflow pauses the session, suppresses automatic
fallback and queued-turn draining, and does not spend a separate summary turn.
The final response may therefore overshoot the configured target by one
provider response.

Raw quota payloads and private steering instructions are not published to the
webview or transcript. When Codex reports a valid 7-day window, the budget menu
shows one compact remaining-usage label; otherwise no usage UI is rendered.

## Changing a budget

Before the first turn, any validated mode can be selected. Once a turn starts,
the mode cannot be changed or reduced. While a session is stopped, the user
can increase its active cap or turn budgeting off; increasing a cap preserves
the session's prior consumption and allows it to resume.

Token targets accept 10,000 through 10,000,000 tokens. Weekly allocations
accept integer values from 1 through 100 percentage points. The composer uses
static budget labels such as `50k` and `5%`.

These guarantees are intentionally approximate because provider accounting,
stream timing, and account-level quota activity can vary at response
boundaries.
