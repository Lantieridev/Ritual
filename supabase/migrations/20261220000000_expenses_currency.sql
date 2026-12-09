-- Additive currency column on expenses (#103).
-- Defaults to ARS so existing rows and legacy offline payloads remain valid.

ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'ARS'
  CHECK (currency ~ '^[A-Z]{3}$');
