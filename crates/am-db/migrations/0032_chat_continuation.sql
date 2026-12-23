-- A continuation owns the pending work. Its predecessor keeps only history.
ALTER TABLE agent_threads ADD COLUMN rotate_accounts INTEGER;
ALTER TABLE agent_threads ADD COLUMN continued_from TEXT;
ALTER TABLE agent_threads ADD COLUMN workspace_thread_id TEXT;
CREATE UNIQUE INDEX one_continuation_per_chat ON agent_threads(continued_from)
    WHERE continued_from IS NOT NULL;

-- A broken provider can be specific to the model or task. Its cooldown must
-- not block a different chat using the same account.
CREATE TABLE chat_account_retries (
    workspace_id TEXT NOT NULL,
    account_id TEXT NOT NULL,
    retry_at TEXT NOT NULL,
    PRIMARY KEY (workspace_id, account_id)
);
