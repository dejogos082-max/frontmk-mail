INSERT OR IGNORE INTO mail_domains(domain,zone_id,enabled,mail_provider,verified_at,created_at)
SELECT domain,zone_id,enabled,mail_provider,verified_at,created_at FROM domains;
INSERT OR IGNORE INTO mail_users(id,email_address,alias,domain,secondary_email,password_hash,password_salt,verified_at,created_at,status,display_name)
SELECT id,email_address,alias,domain,secondary_email,password_hash,password_salt,verified_at,created_at,status,alias FROM users;
INSERT OR IGNORE INTO mail_sessions(id_hash,user_id,created_at,expires_at,revoked_at)
SELECT id_hash,user_id,created_at,expires_at,revoked_at FROM sessions;
INSERT OR IGNORE INTO mail_messages(id,user_id,mailbox,from_name,from_email,to_email,subject,preview,received_at,is_read,is_starred,labels,r2_key,size_bytes,body_text,body_html,is_spam,is_deleted)
SELECT m.id,m.user_id,CASE WHEN m.is_deleted=1 THEN 'trash' WHEN m.is_spam=1 THEN 'spam' ELSE COALESCE(m.folder,'inbox') END,m.sender,m.sender,m.recipients,m.subject,m.snippet,m.received_at,m.is_read,m.is_starred,'[]',r.object_key,m.size_bytes,m.body_text,m.body_html,m.is_spam,m.is_deleted
FROM messages m LEFT JOIN raw_messages r ON r.message_id=m.id;
INSERT OR IGNORE INTO mail_attachments(id,user_id,message_id,r2_key,filename,mime_type,size_bytes)
SELECT a.id,m.user_id,a.message_id,a.object_key,a.filename,a.content_type,a.size_bytes
FROM attachments a JOIN messages m ON m.id=a.message_id;