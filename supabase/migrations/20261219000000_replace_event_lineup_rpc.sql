-- Atomic lineup replacement for an event (#169).
-- Runs DELETE + INSERT in a single PL/pgSQL transaction so a failed insert
-- rolls back the delete and preserves the previous lineup.

CREATE OR REPLACE FUNCTION public.replace_event_lineup(
  p_event_id uuid,
  p_rows jsonb DEFAULT '[]'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NOT public.can_edit_event(p_event_id) THEN
    RAISE EXCEPTION 'Forbidden: cannot edit event %', p_event_id
      USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.lineups
  WHERE event_id = p_event_id;

  IF p_rows IS NOT NULL AND jsonb_array_length(p_rows) > 0 THEN
    INSERT INTO public.lineups (event_id, artist_id, stage, start_time, is_headliner, b2b_group)
    SELECT
      p_event_id,
      (row_data->>'artist_id')::uuid,
      NULLIF(row_data->>'stage', '')::text,
      NULLIF(row_data->>'start_time', '')::time without time zone,
      COALESCE((row_data->>'is_headliner')::boolean, false),
      NULLIF(row_data->>'b2b_group', '')::uuid
    FROM jsonb_array_elements(p_rows) AS row_data;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.replace_event_lineup(uuid, jsonb) TO authenticated;
