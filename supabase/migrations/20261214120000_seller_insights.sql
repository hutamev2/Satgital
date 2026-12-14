-- Satgital • İlan istatistikleri ve doğrulanmış alışveriş puanları
begin;

create schema if not exists private;
grant usage on schema private to anon, authenticated;

create table if not exists private.listing_visitors (
  listing_id uuid not null references public.listings(id) on delete cascade,
  visitor_id uuid not null references auth.users(id) on delete cascade,
  primary key (listing_id, visitor_id)
);
create index if not exists listing_visitors_user on private.listing_visitors(visitor_id);

create table if not exists private.order_ratings (
  order_id uuid primary key references public.market_orders(id) on delete cascade,
  stars smallint not null check (stars between 1 and 5)
);
alter table private.listing_visitors enable row level security;
alter table private.order_ratings enable row level security;
revoke all on private.listing_visitors, private.order_ratings from public, anon, authenticated;

-- İlan sayfasında satıcı hariç her oturum sahibini bir kez say.
-- Kimlik verilmezse kullanıcının kendi satıcı puanını getir.
create or replace function private.seller_summary(item_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  seller uuid := viewer;
begin
  if item_id is not null then
    select seller_id into seller from public.listings where id = item_id and status = 'published';
    if viewer <> seller then
      insert into private.listing_visitors values (item_id, viewer) on conflict do nothing;
    end if;
  end if;
  if seller is null then return null; end if;
  return (
    select jsonb_build_object('score', round(avg(r.stars), 1), 'count', count(*))
    from public.market_orders o join private.order_ratings r on r.order_id = o.id
    where o.seller_id = seller and o.status = 'completed'
  );
end;
$$;

create or replace function private.my_listing_stats()
returns table (listing_id uuid, visitors bigint, favorites bigint)
language sql stable security definer set search_path = '' as $$
  select l.id,
    (select count(*) from private.listing_visitors v where v.listing_id = l.id),
    (select count(*) from public.favorites f where f.listing_id = l.id)
  from public.listings l where l.seller_id = (select auth.uid());
$$;

create or replace function private.my_order_ratings()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(o.id, r.stars), '{}'::jsonb)
  from public.market_orders o join private.order_ratings r on o.id = r.order_id
  where o.buyer_id = (select auth.uid()) and o.status = 'completed';
$$;

create or replace function private.rate_purchase(purchase_id uuid, score integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if score is null or score not between 1 and 5 or not exists (
    select from public.market_orders where id = purchase_id
      and buyer_id = auth.uid() and buyer_id <> seller_id and status = 'completed'
  ) then raise exception 'Bu işlem puanlanamaz.'; end if;
  insert into private.order_ratings values (purchase_id, score)
    on conflict (order_id) do update set stars = excluded.stars;
end;
$$;

create or replace function public.seller_summary(item_id uuid)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.seller_summary(item_id);
$$;
create or replace function public.my_listing_stats()
returns table (listing_id uuid, visitors bigint, favorites bigint)
language sql stable security invoker set search_path = '' as $$
  select * from private.my_listing_stats();
$$;
create or replace function public.my_order_ratings()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.my_order_ratings();
$$;
create or replace function public.rate_purchase(purchase_id uuid, score integer)
returns void language sql security invoker set search_path = '' as $$
  select private.rate_purchase(purchase_id, score);
$$;

revoke execute on function public.seller_summary(uuid), private.seller_summary(uuid),
  public.my_listing_stats(), private.my_listing_stats(), public.my_order_ratings(), private.my_order_ratings(),
  public.rate_purchase(uuid,integer), private.rate_purchase(uuid,integer) from public, anon, authenticated;
grant execute on function public.seller_summary(uuid), private.seller_summary(uuid) to anon, authenticated;
grant execute on function public.my_listing_stats(), private.my_listing_stats(),
  public.my_order_ratings(), private.my_order_ratings(),
  public.rate_purchase(uuid,integer), private.rate_purchase(uuid,integer) to authenticated;
notify pgrst, 'reload schema';
commit;
