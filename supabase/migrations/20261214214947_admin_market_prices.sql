-- Keep the existing seven-day read policy and restrict writes to administrators.
grant insert, update on public.comparison_offers to authenticated;
create policy price_admin_read on public.comparison_offers for select to authenticated
  using ((select private.is_admin()));
create policy price_admin_insert on public.comparison_offers for insert to authenticated
  with check ((select private.is_admin()) and observed_at between now() - interval '7 days' and now()
    and source_listing_id ~ '^[A-Za-z0-9_-]{1,80}$' and length(title) <= 100);
create policy price_admin_update on public.comparison_offers for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()) and observed_at between now() - interval '7 days' and now()
    and source_listing_id ~ '^[A-Za-z0-9_-]{1,80}$' and length(title) <= 100);

create function public.can_record_market_price()
returns boolean language sql stable security invoker set search_path = '' as $$
  select private.is_admin();
$$;
revoke all on function public.can_record_market_price() from public, anon;
grant execute on function public.can_record_market_price() to authenticated;
notify pgrst, 'reload schema';
