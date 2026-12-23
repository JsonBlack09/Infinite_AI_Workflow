-- NULL marks existing chats until their old prompt-based titles are checked.
-- An explicit rename or the first reply permanently clears the pending flag.
ALTER TABLE agent_threads ADD COLUMN title_pending INTEGER CHECK (title_pending IN (0, 1));
CREATE INDEX pending_chat_titles ON agent_threads(coalesce(workspace_thread_id, id))
    WHERE title_pending = 1;
