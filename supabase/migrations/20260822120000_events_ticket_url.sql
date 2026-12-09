-- issue #19: no todas las ticketeras exponen una API de búsqueda pública ni un
-- patrón de URL documentado para armar un deep link. Por eso esto es un link
-- manual por evento, no una integración — mismo patrón ya usado para
-- festivals.website (20260218230000_festivals.sql).
alter table public.events add column if not exists ticket_url text;
