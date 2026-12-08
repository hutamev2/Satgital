create table private.demo_top_ups (
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  amount numeric(12,2) not null,
  primary key (user_id, request_id)
);
revoke all on private.demo_top_ups from public, anon, authenticated;

create function public.demo_top_up(amount numeric, request_id uuid)
returns numeric language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  current_balance numeric;
begin
  if owner_id is null or request_id is null or amount is null or amount <= 0
     or amount > 10000 or round(amount, 2) <> amount then
    raise exception 'Geçersiz yükleme';
  end if;
  insert into private.demo_top_ups values (owner_id, request_id, amount)
  on conflict do nothing;
  if found then
    insert into public.account_balances as wallet (user_id, balance) values (owner_id, amount)
    on conflict (user_id) do update set balance = wallet.balance + excluded.balance;
  elsif not exists (select 1 from private.demo_top_ups t where t.user_id = owner_id and t.request_id = $2 and t.amount = $1) then
    raise exception 'Yükleme tutarı uyuşmuyor';
  end if;
  select balance into current_balance from public.account_balances where user_id = owner_id;
  return current_balance;
end;
$$;
revoke all on function public.demo_top_up(numeric, uuid) from public, anon;
grant execute on function public.demo_top_up(numeric, uuid) to authenticated;
