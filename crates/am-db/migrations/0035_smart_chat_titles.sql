-- Only newly created chats opt into automatic naming. Preserve every old name.
UPDATE agent_threads SET title_pending = 0 WHERE title_pending IS NOT 0;
-- A late result must never overwrite a rename, even to the same text.
ALTER TABLE agent_threads ADD COLUMN title_job TEXT;
CREATE INDEX active_chat_title_jobs ON agent_threads(title_job) WHERE title_job IS NOT NULL;
CREATE INDEX chat_title_family ON agent_threads(coalesce(workspace_thread_id, id));
