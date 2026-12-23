-- Future requests are distinct from queued_turns (retries and device delivery).
CREATE TABLE chat_queues (
    thread_id TEXT PRIMARY KEY REFERENCES agent_threads(id) ON DELETE CASCADE,
    enabled INTEGER NOT NULL DEFAULT 0,
    paused INTEGER NOT NULL DEFAULT 0,
    editing TEXT,
    reason TEXT,
    revision INTEGER NOT NULL DEFAULT 0,
    ready INTEGER NOT NULL DEFAULT 0,
    last_turn TEXT
);
CREATE TABLE chat_queue_items (
    id TEXT PRIMARY KEY,
    thread_id TEXT NOT NULL REFERENCES chat_queues(thread_id) ON DELETE CASCADE ON UPDATE CASCADE,
    client_message_id TEXT NOT NULL,
    position INTEGER NOT NULL,
    permission TEXT NOT NULL,
    body TEXT NOT NULL,
    attachments TEXT NOT NULL DEFAULT '',
    files TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    state TEXT NOT NULL DEFAULT 'pending',
    undo_state TEXT,
    deleted_at TEXT,
    UNIQUE(thread_id, client_message_id)
);
CREATE INDEX chat_queue_order ON chat_queue_items(thread_id,position);

-- Only migrate visible, unsent follow-ups. A retry or a remote instruction
-- may also have echo_user_message set. Leave these with their original owner.
INSERT INTO chat_queues(thread_id, paused, reason)
SELECT DISTINCT thread_id, 1, 'Recovered messages' FROM queued_turns;

INSERT INTO chat_queue_items(id,thread_id,client_message_id,position,permission,body,attachments,created_at)
SELECT q.id,q.thread_id,coalesce(nullif(q.client_message_id,''),q.id),
       row_number() OVER (PARTITION BY q.thread_id ORDER BY q.created_at,q.id),q.permission,
       CASE WHEN instr(q.message,'<octoai-attachments>')>0
            THEN rtrim(substr(q.message,1,instr(q.message,'<octoai-attachments>')-1),char(9,10,13,32)) ELSE q.message END,
       CASE WHEN instr(q.message,'<octoai-attachments>')>0
            THEN substr(q.message,instr(q.message,'<octoai-attachments>')) ELSE '' END,q.created_at
FROM queued_turns q JOIN agent_threads t ON t.id=q.thread_id
WHERE q.echo_user_message=1 AND t.handoff_state!='continued'
  AND NOT EXISTS (SELECT 1 FROM cloud_runs WHERE thread_id=q.thread_id AND reclaimed_at IS NULL)
  AND NOT EXISTS (SELECT 1 FROM collaboration_assignments WHERE thread_id=q.thread_id AND status IN ('queued','running','review'))
  AND NOT EXISTS (SELECT 1 FROM agent_thread_messages m JOIN agent_threads s ON s.id=m.thread_id
                  WHERE coalesce(s.workspace_thread_id,s.id)=coalesce(t.workspace_thread_id,t.id)
                    AND m.type='user_message' AND json_valid(m.content_json)
                    AND (json_extract(m.content_json,'$.client_message_id')=q.client_message_id
                         OR (m.id=t.active_request_id AND json_extract(m.content_json,'$.text')=q.message)))
  AND (EXISTS (SELECT 1 FROM events e WHERE e.kind='thread.message_queued' AND json_valid(e.payload_json)
               AND json_extract(e.payload_json,'$.queue_id')=q.id)
       OR (t.status IN ('review','done','paused','failed','cancelled') AND t.active_request_id IS NULL
           AND q.policy_envelope_id IS NULL AND t.handoff_state IN ('none','resolved')))
ON CONFLICT(thread_id,client_message_id) DO NOTHING;
-- Resolve legacy names once so a refresh doesn't parse megabytes of base64.
WITH payload AS (
    SELECT id,substr(attachments,length('<octoai-attachments>')+1,
            length(attachments)-length('<octoai-attachments></octoai-attachments>')) AS data
    FROM chat_queue_items WHERE attachments!=''
)
UPDATE chat_queue_items AS i SET files=coalesce((
    SELECT group_concat(json_extract(j.value,'$.name'),', ')
    FROM payload p, json_each(CASE WHEN json_valid(p.data) THEN p.data ELSE '[]' END) j
    WHERE p.id=i.id AND j.type='object'
),'Attachment') WHERE i.attachments!='';
DELETE FROM queued_turns WHERE id IN (SELECT id FROM chat_queue_items);
DELETE FROM chat_queues WHERE NOT EXISTS (SELECT 1 FROM chat_queue_items i WHERE i.thread_id=chat_queues.thread_id);
