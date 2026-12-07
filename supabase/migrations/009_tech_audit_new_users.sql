ALTER TABLE tech_audit
  ADD COLUMN IF NOT EXISTS new_users_status TEXT,
  ADD COLUMN IF NOT EXISTS new_users_comment TEXT;
