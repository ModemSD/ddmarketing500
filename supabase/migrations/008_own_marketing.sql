-- Собственный маркетинг стартапов (каналы, бюджеты, результаты)
ALTER TABLE startups
ADD COLUMN IF NOT EXISTS own_marketing_spend_rub INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS own_marketing_channels JSONB NOT NULL DEFAULT '[]'::jsonb;
