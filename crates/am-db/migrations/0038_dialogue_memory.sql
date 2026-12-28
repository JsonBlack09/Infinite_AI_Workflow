-- One incremental digest per chat part. Editing/deleting its source
-- transcript invalidates the digest via the original message id.
CREATE TABLE dialogue_memory (
    thread_id TEXT PRIMARY KEY REFERENCES agent_threads(id) ON DELETE CASCADE,
    through_id TEXT NOT NULL REFERENCES agent_thread_messages(id) ON DELETE CASCADE,
    digest TEXT NOT NULL
);
CREATE TABLE dialogue_windows (
    target TEXT PRIMARY KEY,
    tokens INTEGER NOT NULL
);
