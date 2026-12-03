ALTER TABLE mail_attachments ADD COLUMN expires_at INTEGER;
ALTER TABLE mail_messages ADD COLUMN raw_expires_at INTEGER;
CREATE INDEX IF NOT EXISTS mail_attachments_expiry_idx ON mail_attachments(expires_at);
CREATE INDEX IF NOT EXISTS mail_messages_raw_expiry_idx ON mail_messages(raw_expires_at);
CREATE INDEX IF NOT EXISTS mail_attachments_message_idx ON mail_attachments(message_id,user_id);