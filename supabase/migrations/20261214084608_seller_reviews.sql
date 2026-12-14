-- Alışverişi tamamlayan üyelerin satıcı değerlendirmeleri
begin;
create schema if not exists private;
grant usage on schema private to anon, authenticated;

-- İlk kurulumda veya daha önce yalnızca puanlama kurulmuşsa çalışır.
create table if not exists private.order_ratings (
  order_id uuid primary key references public.market_orders(id) on delete cascade,
  stars smallint not null check (stars between 1 and 5)
);
alter table private.order_ratings enable row level security;
revoke all on private.order_ratings from public, anon, authenticated;
alter table private.order_ratings
  add column if not exists review_text text check (char_length(review_text) <= 400),
  add column if not exists reviewed_at timestamptz;

create or replace function private.review_purchase(purchase_id uuid, score integer, feedback text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if score is null or score not between 1 and 5 or char_length(feedback) > 400 or not exists (
    select 1 from public.market_orders where id = purchase_id and status = 'completed'
      and buyer_id = auth.uid() and buyer_id <> seller_id
  ) then raise exception 'Değerlendirme kaydedilemedi.'; end if;
  insert into private.order_ratings(order_id, stars, review_text, reviewed_at)
  values (purchase_id, score, nullif(btrim(feedback), ''), now())
  on conflict (order_id) do update set stars = excluded.stars,
    review_text = excluded.review_text, reviewed_at = excluded.reviewed_at;
end;
$$;

create or replace function private.my_purchase_reviews()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(o.id, jsonb_build_object('stars', r.stars,
    'text', coalesce(r.review_text, ''))), '{}'::jsonb)
  from public.market_orders o join private.order_ratings r on r.order_id = o.id
  where o.buyer_id = (select auth.uid()) and o.status = 'completed';
$$;

-- Alıcı, sipariş ve iletişim bilgileri bu yanıta dahil edilmez.
create or replace function private.seller_reviews(seller uuid, page_index integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if seller is null or (seller is distinct from auth.uid() and not exists (
    select 1 from public.listings where seller_id = seller and status = 'published'
  )) then return null; end if;
  return (
    with sales as (
      select o.id, r.stars, r.review_text, r.reviewed_at
      from public.market_orders o left join private.order_ratings r on r.order_id = o.id
      where o.seller_id = seller and o.status = 'completed'
    )
    select jsonb_build_object(
      'sales', count(*), 'count', count(stars), 'score', round(avg(stars), 1),
      'distribution', jsonb_build_array(count(*) filter (where stars=1), count(*) filter (where stars=2),
        count(*) filter (where stars=3), count(*) filter (where stars=4), count(*) filter (where stars=5)),
      'reviews', coalesce((select jsonb_agg(jsonb_build_object(
        'stars', s.stars, 'text', s.review_text, 'date', s.reviewed_at) order by s.reviewed_at desc nulls last, s.id)
        from (select * from sales where stars is not null order by reviewed_at desc nulls last, id
              limit 10 offset greatest(0, page_index)::bigint * 10) s), '[]'::jsonb)
    ) from sales
  );
end;
$$;

create or replace function public.review_purchase(purchase_id uuid, score integer, feedback text)
returns void language sql security invoker set search_path = '' as $$
  select private.review_purchase(purchase_id, score, feedback);
$$;
create or replace function public.my_purchase_reviews()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.my_purchase_reviews();
$$;
create or replace function public.seller_reviews(seller uuid, page_index integer default 0)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.seller_reviews(seller, page_index);
$$;
revoke execute on function public.review_purchase(uuid,integer,text), private.review_purchase(uuid,integer,text),
  public.my_purchase_reviews(), private.my_purchase_reviews(), public.seller_reviews(uuid,integer),
  private.seller_reviews(uuid,integer) from public, anon, authenticated;
grant execute on function public.review_purchase(uuid,integer,text), private.review_purchase(uuid,integer,text),
  public.my_purchase_reviews(), private.my_purchase_reviews() to authenticated;
grant execute on function public.seller_reviews(uuid,integer), private.seller_reviews(uuid,integer) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
