-- Reviewed SQL for production: enrich the demo user's past
-- "Los Fundamentalistas del Aire Acondicionado" show at Estadio Único de La Plata
-- (event 6fda1612-79ea-40e2-bbc3-496726715ae1) with 3 photos and realistic expenses.
-- Idempotent: inserts/upserts only, scoped to the demo user and that event.
-- NOT applied to production automatically; apply manually after review.

begin;

do $$
declare
  v_demo_user_id uuid;
  v_event_id uuid := '6fda1612-79ea-40e2-bbc3-496726715ae1';
  v_event_date timestamptz;
  v_exp_transport_id uuid;
  v_exp_food_id uuid;
  v_friend_ids uuid[];
  v_friend_id uuid;
begin
  select id into v_demo_user_id
  from auth.users
  where coalesce((raw_app_meta_data ->> 'is_demo')::boolean, false) = true
  limit 1;

  if v_demo_user_id is null then
    raise notice 'No demo user found (is_demo = true); skipping.';
    return;
  end if;

  select date into v_event_date
  from public.events
  where id = v_event_id
  limit 1;

  if v_event_date is null then
    raise notice 'Event % not found; skipping.', v_event_id;
    return;
  end if;

  -- =========================================================================
  -- 1. PHOTOS (3 CC BY 2.0 photos by Prensa TV Pública)
  -- =========================================================================
  if not exists (
    select 1 from public.event_photos
    where event_id = v_event_id
      and user_id = v_demo_user_id
      and storage_path = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a7/Futurock_%2815177792153%29.jpg/1920px-Futurock_%2815177792153%29.jpg'
  ) then
    insert into public.event_photos (event_id, user_id, storage_path, caption)
    values (
      v_event_id,
      v_demo_user_id,
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a7/Futurock_%2815177792153%29.jpg/1920px-Futurock_%2815177792153%29.jpg',
      'Foto: Prensa TV Pública · CC BY 2.0'
    );
  end if;

  if not exists (
    select 1 from public.event_photos
    where event_id = v_event_id
      and user_id = v_demo_user_id
      and storage_path = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/Futurock_%2815798780902%29.jpg/1920px-Futurock_%2815798780902%29.jpg'
  ) then
    insert into public.event_photos (event_id, user_id, storage_path, caption)
    values (
      v_event_id,
      v_demo_user_id,
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/Futurock_%2815798780902%29.jpg/1920px-Futurock_%2815798780902%29.jpg',
      'Foto: Prensa TV Pública · CC BY 2.0'
    );
  end if;

  if not exists (
    select 1 from public.event_photos
    where event_id = v_event_id
      and user_id = v_demo_user_id
      and storage_path = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d6/Futurock_%2815797197155%29.jpg/1920px-Futurock_%2815797197155%29.jpg'
  ) then
    insert into public.event_photos (event_id, user_id, storage_path, caption)
    values (
      v_event_id,
      v_demo_user_id,
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d6/Futurock_%2815797197155%29.jpg/1920px-Futurock_%2815797197155%29.jpg',
      'Foto: Prensa TV Pública · CC BY 2.0'
    );
  end if;

  -- =========================================================================
  -- 2. EXPENSES (Entrada, Micro ida y vuelta, Comida, Remera)
  -- =========================================================================
  if not exists (
    select 1 from public.expenses
    where user_id = v_demo_user_id
      and event_id = v_event_id
      and category = 'Entrada'
      and note = 'Entrada Campo'
  ) then
    insert into public.expenses (user_id, amount, category, note, event_id, date)
    values (v_demo_user_id, 45000, 'Entrada', 'Entrada Campo', v_event_id, v_event_date);
  end if;

  select id into v_exp_transport_id
  from public.expenses
  where user_id = v_demo_user_id
    and event_id = v_event_id
    and category = 'Transporte'
    and note = 'Micro ida y vuelta a La Plata'
  limit 1;

  if v_exp_transport_id is null then
    insert into public.expenses (user_id, amount, category, note, event_id, date)
    values (v_demo_user_id, 28000, 'Transporte', 'Micro ida y vuelta a La Plata', v_event_id, v_event_date)
    returning id into v_exp_transport_id;
  end if;

  select id into v_exp_food_id
  from public.expenses
  where user_id = v_demo_user_id
    and event_id = v_event_id
    and category = 'Comida y bebida'
    and note = 'Comida y bebida'
  limit 1;

  if v_exp_food_id is null then
    insert into public.expenses (user_id, amount, category, note, event_id, date)
    values (v_demo_user_id, 12000, 'Comida y bebida', 'Comida y bebida', v_event_id, v_event_date)
    returning id into v_exp_food_id;
  end if;

  if not exists (
    select 1 from public.expenses
    where user_id = v_demo_user_id
      and event_id = v_event_id
      and category = 'Merch'
      and note = 'Remera de la gira'
  ) then
    insert into public.expenses (user_id, amount, category, note, event_id, date)
    values (v_demo_user_id, 25000, 'Merch', 'Remera de la gira', v_event_id, v_event_date);
  end if;

  -- =========================================================================
  -- 3. EXPENSE SPLITS (split transport & food with up to 2 companions)
  -- =========================================================================
  select array(
    select id
    from auth.users
    where id <> v_demo_user_id
    order by created_at asc
    limit 2
  ) into v_friend_ids;

  if v_friend_ids is not null and array_length(v_friend_ids, 1) > 0 then
    foreach v_friend_id in array v_friend_ids loop
      if v_exp_transport_id is not null then
        insert into public.expense_splits (expense_id, user_id)
        values (v_exp_transport_id, v_friend_id)
        on conflict (expense_id, user_id) do nothing;
      end if;

      if v_exp_food_id is not null then
        insert into public.expense_splits (expense_id, user_id)
        values (v_exp_food_id, v_friend_id)
        on conflict (expense_id, user_id) do nothing;
      end if;
    end loop;
  end if;
end $$;

commit;
