ALTER TABLE daily_product_metrics
  ADD COLUMN IF NOT EXISTS new_ai_dau INTEGER,
  ADD COLUMN IF NOT EXISTS new_ai_users INTEGER,
  ADD COLUMN IF NOT EXISTS new_llm_requests INTEGER;
