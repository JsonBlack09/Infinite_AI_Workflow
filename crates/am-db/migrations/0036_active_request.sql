-- Keep the source of an unfinished task across chat parts without copying
-- the user's message or attachments into the queue or progress summaries.
ALTER TABLE agent_threads ADD COLUMN active_request_id TEXT
    REFERENCES agent_thread_messages(id) ON DELETE SET NULL;
CREATE INDEX idx_active_request ON agent_threads(active_request_id)
    WHERE active_request_id IS NOT NULL;
