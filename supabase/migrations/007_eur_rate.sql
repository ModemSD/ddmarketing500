-- Глобальная настройка курса евро (по умолчанию 100 ₽)
INSERT INTO dashboard_settings (key, value)
VALUES ('eur_rate_rub', '100')
ON CONFLICT (key) DO NOTHING;
