-- Add 'missed' status to attendance_status enum and optional missed_reasons (#90).

ALTER TYPE public.attendance_status ADD VALUE IF NOT EXISTS 'missed';

ALTER TABLE public.attendance
  ADD COLUMN IF NOT EXISTS missed_reasons text[] NOT NULL DEFAULT '{}'
  CHECK (missed_reasons <@ ARRAY['money', 'company', 'transport', 'sold_out', 'schedule', 'other']::text[]);
