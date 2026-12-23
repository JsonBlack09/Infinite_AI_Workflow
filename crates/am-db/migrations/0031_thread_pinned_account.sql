-- NULL follows the account pool. An explicit choice belongs only to this chat.
ALTER TABLE agent_threads ADD COLUMN pinned_account_id TEXT;
