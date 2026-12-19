CREATE INDEX IF NOT EXISTS mail_mailbox_messages_unseen_idx
    ON mail_mailbox_messages (mailbox_id)
    WHERE NOT is_seen AND NOT is_deleted;

CREATE INDEX IF NOT EXISTS chat_events_room_ts_idx
    ON chat_events (room_id, origin_server_ts);

CREATE INDEX IF NOT EXISTS chat_events_room_preview_idx
    ON chat_events (room_id, stream_pos DESC)
    WHERE event_type IN ('m.room.message', 'm.room.encrypted') AND redacted_by IS NULL;
