begin;

create table if not exists public.listing_offers (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  buyer_id uuid not null references auth.users(id) on delete cascade,
  seller_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  unique (listing_id, buyer_id)
);
alter table public.listing_offers enable row level security;
revoke all on public.listing_offers from public, anon, authenticated;
grant select on public.listing_offers to authenticated;
drop policy if exists offer_participants_read on public.listing_offers;
create policy offer_participants_read on public.listing_offers for select to authenticated
  using ((select auth.uid()) in (buyer_id, seller_id));

create or replace function public.make_listing_offer(item uuid, offered_amount numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare
  ad public.listings;
  buyer uuid := auth.uid();
begin
  select * into ad from public.listings where id = item for update;
  if buyer is null or ad.status is distinct from 'published' or ad.seller_id = buyer
     or offered_amount is null or offered_amount <= 0 or offered_amount >= ad.price
     or round(offered_amount, 2) <> offered_amount then
    raise exception 'Geçerli bir teklif tutarı gir.';
  end if;
  insert into public.listing_offers as current_offer(listing_id, buyer_id, seller_id, amount)
    values (item, buyer, ad.seller_id, offered_amount)
    on conflict (listing_id, buyer_id) do update
      set amount = excluded.amount, status = 'pending'
      where current_offer.status = 'rejected';
  if not found then
    raise exception 'Bu ilan için zaten açık bir teklifin var.';
  end if;
end;
$$;

create or replace function public.answer_listing_offer(item uuid, offer uuid, accept_offer boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  ad public.listings;
begin
  select * into ad from public.listings where id = item for update;
  if auth.uid() is null or ad.seller_id is distinct from auth.uid()
     or ad.status is distinct from 'published' or accept_offer is null then
    raise exception 'Bu teklif yanıtlanamaz.';
  end if;
  update public.listing_offers
  set status = case when accept_offer then 'accepted' else 'rejected' end
  where id = offer and listing_id = item and seller_id = auth.uid() and status = 'pending';
  if not found then raise exception 'Teklif artık beklemede değil.'; end if;
end;
$$;

create or replace function public.buy_listing_offer(item uuid, offer uuid, expected_price numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ad public.listings;
  buyer uuid := auth.uid();
  deal numeric;
begin
  select * into ad
  from public.listings
  where id = item
  for update;

  if buyer is null or ad.status is distinct from 'published' or ad.seller_id = buyer then
    raise exception 'Bu ilan satın alınamaz.';
  end if;

  select amount into deal from public.listing_offers
  where id = offer and listing_id = item and buyer_id = buyer
    and seller_id = ad.seller_id and status = 'accepted';
  if deal is null or deal is distinct from expected_price then
    raise exception 'Fiyat değişti. İlanı yenileyin.';
  end if;

  update public.account_balances
  set balance = balance - deal
  where user_id = buyer and balance >= deal;

  if not found then
    raise exception 'Yetersiz bakiye.';
  end if;

  insert into public.market_orders(
    listing_id, buyer_id, seller_id, title, cover_path, amount, status
  )
  values (
    item,
    buyer,
    ad.seller_id,
    ad.title,
    (
      select object_path
      from public.listing_images
      where listing_id = item
      order by sort_order
      limit 1
    ),
    deal,
    'pending'
  );

  update public.listings
  set status = 'archived'
  where id = item;

  delete from public.listing_offers where listing_id = item;
end
$$;

revoke all on function public.make_listing_offer(uuid,numeric),
  public.answer_listing_offer(uuid,uuid,boolean), public.buy_listing_offer(uuid,uuid,numeric)
  from public, anon;
grant execute on function public.make_listing_offer(uuid,numeric),
  public.answer_listing_offer(uuid,uuid,boolean), public.buy_listing_offer(uuid,uuid,numeric)
  to authenticated;
notify pgrst, 'reload schema';

commit;
