-- Количество одобренных траншей у каждого стартапа
ALTER TABLE startups
ADD COLUMN IF NOT EXISTS approved_tranches INTEGER NOT NULL DEFAULT 0;

-- Глобальная настройка суммы 1 транша (по умолчанию 300 000 ₽)
INSERT INTO dashboard_settings (key, value)
VALUES ('tranche_amount_rub', '300000')
ON CONFLICT (key) DO NOTHING;
