-- Keyset pagination of the venue / artist / festival lists (src/core/pagination/cursor.ts).
--
-- PostgREST turns `.or('name.gt."k",and(name.eq."k",id.gt."i")')` plus
-- `.order('name').order('id').limit(n + 1)` into the predicate and ordering used by
-- public.__pgt_walk below, so walking every page with it proves: no duplicates, no
-- gaps, a stable order (including ties on the sort column), and that RLS still
-- filters what each role can page through.
BEGIN;
SELECT plan(15);

-- Walks a whole table page by page, exactly like the application does, as the caller.
CREATE FUNCTION public.__pgt_walk(p_table text, p_col text, p_type text, p_dir text, p_size int)
RETURNS uuid[]
LANGUAGE plpgsql
AS $f$
DECLARE
  op text := CASE WHEN p_dir = 'desc' THEN '<' ELSE '>' END;
  sql text;
  r record;
  ids uuid[] := '{}';
  cur_k text;
  cur_id uuid;
  last_k text;
  last_id uuid;
  n int;
  more boolean;
BEGIN
  sql := format(
    'select id, %1$I::text as k from public.%2$I where ($1::text is null) or %1$I %3$s $1::%4$s or (%1$I = $1::%4$s and id %3$s $2) order by %1$I %5$s, id %5$s limit %6$s',
    p_col, p_table, op, p_type, p_dir, p_size + 1
  );
  LOOP
    n := 0;
    more := false;
    FOR r IN EXECUTE sql USING cur_k, cur_id LOOP
      n := n + 1;
      IF n <= p_size THEN
        ids := ids || r.id;
        last_k := r.k;
        last_id := r.id;
      ELSE
        more := true;
      END IF;
    END LOOP;
    EXIT WHEN NOT more;
    cur_k := last_k;
    cur_id := last_id;
  END LOOP;
  RETURN ids;
END;
$f$;

-- 75 of each, with awkward names (commas, quotes, parentheses, dots, accents, mixed case).
INSERT INTO public.venues (name)
SELECT CASE
  WHEN i % 10 = 0 THEN format('PGT Venue, "%s" (Sala).', i)
  WHEN i % 10 = 1 THEN format('PGT Ñandú %s', i)
  WHEN i % 10 = 2 THEN format('pgt venue %s', i)
  ELSE format('PGT Venue %s', i)
END
FROM generate_series(1, 75) AS i;

INSERT INTO public.artists (name)
SELECT CASE
  WHEN i % 10 = 0 THEN format('PGT Artist, "%s" (en vivo).', i)
  WHEN i % 10 = 1 THEN format('PGT Árbol %s', i)
  WHEN i % 10 = 2 THEN format('pgt artist %s', i)
  ELSE format('PGT Artist %s', i)
END
FROM generate_series(1, 75) AS i;

-- Festivals share start dates on purpose, so only the id tie-break keeps the order stable.
INSERT INTO public.festivals (name, start_date)
SELECT format('PGT Festival %s', i), DATE '2026-01-01' + (i % 12)
FROM generate_series(1, 75) AS i;

-- Demo rows: hidden from everyone except a demo session.
INSERT INTO public.venues (name, is_demo) SELECT format('PGT Demo Venue %s', i), true FROM generate_series(1, 5) AS i;
INSERT INTO public.artists (name, is_demo) SELECT format('PGT Demo Artist %s', i), true FROM generate_series(1, 5) AS i;
INSERT INTO public.festivals (name, start_date, is_demo)
SELECT format('PGT Demo Festival %s', i), DATE '2026-06-01', true FROM generate_series(1, 5) AS i;

INSERT INTO auth.users (id, email)
VALUES ('11111111-1111-1111-1111-111111111111', 'pager@test.local')
ON CONFLICT (id) DO NOTHING;

-- 1-3. As a signed-in user: the walk matches the full ordering, row for row.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', true);

SELECT is(
  public.__pgt_walk('venues', 'name', 'text', 'asc', 7),
  (SELECT array_agg(id ORDER BY name, id) FROM public.venues),
  'venues: paging by (name, id) returns every row once, in the full order'
);
SELECT is(
  public.__pgt_walk('artists', 'name', 'text', 'asc', 7),
  (SELECT array_agg(id ORDER BY name, id) FROM public.artists),
  'artists: paging by (name, id) returns every row once, in the full order'
);
SELECT is(
  public.__pgt_walk('festivals', 'start_date', 'date', 'desc', 7),
  (SELECT array_agg(id ORDER BY start_date DESC, id DESC) FROM public.festivals),
  'festivals: paging by (start_date desc, id desc) returns every row once, in the full order'
);

-- 4-6. Nothing repeats, and the page size does not change the result.
SELECT is(
  (SELECT count(DISTINCT x)::int FROM unnest(public.__pgt_walk('venues', 'name', 'text', 'asc', 30)) AS x),
  cardinality(public.__pgt_walk('venues', 'name', 'text', 'asc', 30)),
  'venues: no duplicates at the production page size (30)'
);
SELECT is(
  public.__pgt_walk('artists', 'name', 'text', 'asc', 1),
  public.__pgt_walk('artists', 'name', 'text', 'asc', 100),
  'artists: a page size of 1 and of 100 yield the same sequence'
);
SELECT cmp_ok(
  (SELECT count(*)::int FROM public.festivals WHERE name LIKE 'PGT Festival%'),
  '>',
  (SELECT count(DISTINCT start_date)::int FROM public.festivals WHERE name LIKE 'PGT Festival%'),
  'festivals: the seed really has ties on the sort column'
);

-- 7-9. The seeded real rows are all reachable (75 each), demo rows are not.
SELECT is((SELECT count(*)::int FROM unnest(public.__pgt_walk('venues', 'name', 'text', 'asc', 7)) AS x JOIN public.venues v ON v.id = x WHERE v.name ILIKE 'PGT venue%' OR v.name ILIKE 'PGT Ñandú%'), 75, 'venues: all 75 seeded rows are paged through');
SELECT is((SELECT count(*)::int FROM unnest(public.__pgt_walk('artists', 'name', 'text', 'asc', 7)) AS x JOIN public.artists a ON a.id = x WHERE a.name ILIKE 'PGT artist%' OR a.name ILIKE 'PGT Árbol%'), 75, 'artists: all 75 seeded rows are paged through');
SELECT is((SELECT count(*)::int FROM unnest(public.__pgt_walk('festivals', 'start_date', 'date', 'desc', 7)) AS x JOIN public.festivals f ON f.id = x WHERE f.name LIKE 'PGT Festival%'), 75, 'festivals: all 75 seeded rows are paged through');

-- 10-12. RLS still applies while paging: a normal user never walks into demo rows.
SELECT is(
  (SELECT count(*)::int FROM unnest(public.__pgt_walk('venues', 'name', 'text', 'asc', 7)) AS x JOIN public.venues v ON v.id = x WHERE v.is_demo),
  0, 'venues: demo rows are not reachable by paging'
);
SELECT is(
  (SELECT count(*)::int FROM unnest(public.__pgt_walk('artists', 'name', 'text', 'asc', 7)) AS x JOIN public.artists a ON a.id = x WHERE a.is_demo),
  0, 'artists: demo rows are not reachable by paging'
);
SELECT is(
  (SELECT count(*)::int FROM unnest(public.__pgt_walk('festivals', 'start_date', 'date', 'desc', 7)) AS x JOIN public.festivals f ON f.id = x WHERE f.is_demo),
  0, 'festivals: demo rows are not reachable by paging'
);

-- 13. A demo session does page through its own demo rows.
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1","app_metadata":{"is_demo":true}}', true);
SELECT is(
  (SELECT count(*)::int FROM unnest(public.__pgt_walk('venues', 'name', 'text', 'asc', 7)) AS x JOIN public.venues v ON v.id = x WHERE v.is_demo),
  5, 'venues: a demo session pages through the 5 demo rows'
);

-- 14. Anonymous visitors read the catalog but cannot write to it.
RESET ROLE;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SELECT is(
  public.__pgt_walk('venues', 'name', 'text', 'asc', 7),
  (SELECT array_agg(id ORDER BY name, id) FROM public.venues),
  'venues: anon pages through the same full order'
);
SELECT throws_ok(
  $$INSERT INTO public.venues (name) VALUES ('PGT anon venue')$$,
  '42501',
  NULL,
  'venues: anon still cannot insert'
);

SELECT * FROM finish();
ROLLBACK;
