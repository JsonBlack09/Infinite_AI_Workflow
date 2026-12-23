-- Existing chats continue to use their configured pool order.
ALTER TABLE agent_threads ADD COLUMN rotation_strategy TEXT NOT NULL DEFAULT 'in_order'
    CHECK (rotation_strategy IN ('in_order', 'weekly_balance'));
