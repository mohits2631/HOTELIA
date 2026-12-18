-- HOTELIA schema, booking transactions and row-level security.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '', full_name text not null default '', phone text not null default '',
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.profiles add column if not exists email text not null default '';
create table if not exists public.hotel_settings (
  id uuid primary key default gen_random_uuid(), hotel_name text not null, description text not null,
  address text not null, phone text not null, email text not null, facilities text[] not null default '{}',
  check_in_time time not null default '14:00', check_out_time time not null default '11:00',
  currency char(3) not null default 'INR', sample_tax_rate numeric(5,2) not null default 5 check(sample_tax_rate between 0 and 100),
  updated_at timestamptz not null default now()
);
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(), room_number text not null unique, room_name text not null,
  category text not null, description text not null, price_per_night numeric(12,2) not null check(price_per_night > 0),
  capacity smallint not null check(capacity between 1 and 20), amenities text[] not null default '{}', image_url text not null,
  operational_status text not null default 'active' check(operational_status in ('active','maintenance')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(), booking_code text not null unique,
  user_id uuid not null references public.profiles(id), room_id uuid not null references public.rooms(id),
  check_in date not null, check_out date not null, number_of_guests smallint not null check(number_of_guests > 0),
  guest_name text not null, guest_email text not null, guest_phone text not null, special_requests text,
  room_rate_snapshot numeric(12,2) not null check(room_rate_snapshot > 0), nights integer not null check(nights > 0),
  subtotal numeric(12,2) not null check(subtotal >= 0), discount numeric(12,2) not null default 0 check(discount >= 0),
  tax_rate_snapshot numeric(5,2) not null check(tax_rate_snapshot between 0 and 100),
  tax_amount numeric(12,2) not null check(tax_amount >= 0), total_amount numeric(12,2) not null check(total_amount >= 0),
  booking_status text not null default 'confirmed' check(booking_status in ('confirmed','checked_in','checked_out','cancelled')),
  payment_status text not null check(payment_status in ('pending','paid')),
  payment_method text not null check(payment_method in ('pay_at_hotel','demo')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  constraint booking_dates_valid check(check_out > check_in),
  constraint booking_capacity_positive check(number_of_guests <= 20)
);
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(), invoice_number text not null unique,
  booking_id uuid not null unique references public.bookings(id) on delete restrict,
  subtotal numeric(12,2) not null, discount numeric(12,2) not null, tax_rate numeric(5,2) not null,
  tax_amount numeric(12,2) not null, total_amount numeric(12,2) not null, generated_at timestamptz not null default now()
);
create index if not exists bookings_room_dates_idx on public.bookings(room_id,check_in,check_out) where booking_status <> 'cancelled';
create index if not exists bookings_user_created_idx on public.bookings(user_id,created_at desc);
create index if not exists bookings_status_idx on public.bookings(booking_status,check_in);
create index if not exists invoices_number_idx on public.invoices(invoice_number);

create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
create or replace function public.create_customer_profile() returns trigger language plpgsql security definer set search_path=public,auth as $$
begin insert into public.profiles(id,email,full_name,phone,role) values(new.id,coalesce(new.email,''),coalesce(new.raw_user_meta_data->>'full_name',''),coalesce(new.raw_user_meta_data->>'phone',''),'customer') on conflict(id) do nothing; return new; end $$;
drop trigger if exists on_auth_user_created_hotelia on auth.users;
create trigger on_auth_user_created_hotelia after insert on auth.users for each row execute function public.create_customer_profile();
create or replace function public.sync_auth_profile_email() returns trigger language plpgsql security definer set search_path=public,auth as $$
begin update public.profiles set email=coalesce(new.email,'') where id=new.id; return new; end $$;
drop trigger if exists on_auth_email_updated_hotelia on auth.users;
create trigger on_auth_email_updated_hotelia after update of email on auth.users for each row when(old.email is distinct from new.email) execute function public.sync_auth_profile_email();
create or replace function public.prevent_self_role_change() returns trigger language plpgsql as $$
begin if auth.uid() is not null and new.role is distinct from old.role then raise exception 'Role changes require a trusted database administrator'; end if; return new; end $$;
drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role before update on public.profiles for each row execute function public.prevent_self_role_change();
drop trigger if exists hotel_settings_updated on public.hotel_settings;
create trigger hotel_settings_updated before update on public.hotel_settings for each row execute function public.set_updated_at();
drop trigger if exists rooms_updated on public.rooms;
create trigger rooms_updated before update on public.rooms for each row execute function public.set_updated_at();
drop trigger if exists profiles_updated on public.profiles;
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists bookings_updated on public.bookings;
create trigger bookings_updated before update on public.bookings for each row execute function public.set_updated_at();

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.profiles where id=auth.uid() and role='admin')
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon,authenticated;
create or replace function public.user_has_room_booking(p_room_id uuid) returns boolean language sql stable security definer set search_path=public as $$
  select auth.uid() is not null and exists(select 1 from public.bookings b where b.room_id=p_room_id and b.user_id=auth.uid())
$$;
revoke all on function public.user_has_room_booking(uuid) from public;
grant execute on function public.user_has_room_booking(uuid) to anon,authenticated;

alter table public.profiles enable row level security;
alter table public.hotel_settings enable row level security;
alter table public.rooms enable row level security;
alter table public.bookings enable row level security;
alter table public.invoices enable row level security;

drop policy if exists profile_read_self_or_admin on public.profiles;
create policy profile_read_self_or_admin on public.profiles for select to authenticated using(id=auth.uid() or public.is_admin());
drop policy if exists profile_update_self on public.profiles;
create policy profile_update_self on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
drop policy if exists profile_admin_update on public.profiles;
create policy profile_admin_update on public.profiles for update to authenticated using(public.is_admin()) with check(public.is_admin());
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update(full_name,phone) on public.profiles to authenticated;

drop policy if exists hotel_settings_public_read on public.hotel_settings;
create policy hotel_settings_public_read on public.hotel_settings for select to anon,authenticated using(true);
drop policy if exists hotel_settings_admin_write on public.hotel_settings;
create policy hotel_settings_admin_write on public.hotel_settings for all to authenticated using(public.is_admin()) with check(public.is_admin());
revoke all on public.hotel_settings from anon,authenticated;
grant select on public.hotel_settings to anon,authenticated;
grant insert,update,delete on public.hotel_settings to authenticated;

drop policy if exists rooms_public_active_read on public.rooms;
create policy rooms_public_active_read on public.rooms for select to anon,authenticated using(operational_status='active' or public.is_admin() or public.user_has_room_booking(id));
drop policy if exists rooms_admin_write on public.rooms;
create policy rooms_admin_write on public.rooms for all to authenticated using(public.is_admin()) with check(public.is_admin());
revoke all on public.rooms from anon,authenticated;
grant select on public.rooms to anon,authenticated;
grant insert,update,delete on public.rooms to authenticated;

drop policy if exists bookings_read_own_or_admin on public.bookings;
create policy bookings_read_own_or_admin on public.bookings for select to authenticated using(user_id=auth.uid() or public.is_admin());
revoke all on public.bookings from anon,authenticated;
grant select on public.bookings to authenticated;

drop policy if exists invoices_read_own_or_admin on public.invoices;
create policy invoices_read_own_or_admin on public.invoices for select to authenticated using(public.is_admin() or exists(select 1 from public.bookings b where b.id=booking_id and b.user_id=auth.uid()));
revoke all on public.invoices from anon,authenticated;
grant select on public.invoices to authenticated;

create or replace function public.create_booking(
 p_room_id uuid,p_check_in date,p_check_out date,p_number_of_guests integer,
 p_guest_name text,p_guest_email text,p_guest_phone text,p_special_requests text,p_payment_method text
) returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_user uuid:=auth.uid(); v_room public.rooms%rowtype; v_tax numeric(5,2); v_nights integer; v_subtotal numeric(12,2); v_tax_amount numeric(12,2); v_total numeric(12,2); v_id uuid; v_code text; v_invoice text; v_pay text;
begin
 if v_user is null then raise exception 'Please sign in to book'; end if;
 if p_check_in is null or p_check_out is null or p_check_in < current_date or p_check_out <= p_check_in then raise exception 'Choose valid future check-in and check-out dates'; end if;
 if p_guest_name is null or length(trim(p_guest_name))<2 or length(p_guest_email)>254 or p_guest_phone is null or length(trim(p_guest_phone))<7 then raise exception 'Guest details are incomplete'; end if;
 if p_payment_method not in ('pay_at_hotel','demo') then raise exception 'Choose a valid payment option'; end if;
 select * into v_room from public.rooms where id=p_room_id for update;
 if not found or v_room.operational_status<>'active' then raise exception 'This room is not available'; end if;
 if p_number_of_guests<1 or p_number_of_guests>v_room.capacity then raise exception 'Guest count exceeds this room capacity'; end if;
 if exists(select 1 from public.bookings b where b.room_id=p_room_id and b.booking_status<>'cancelled' and b.check_in<p_check_out and b.check_out>p_check_in) then raise exception 'This room has already been booked for those dates'; end if;
 select sample_tax_rate into v_tax from public.hotel_settings order by updated_at desc limit 1;
 if v_tax is null then raise exception 'Hotel settings are missing'; end if;
 v_nights:=p_check_out-p_check_in; v_subtotal:=round(v_room.price_per_night*v_nights,2); v_tax_amount:=round(v_subtotal*v_tax/100,2); v_total:=v_subtotal+v_tax_amount;
 v_code:='HTL-'||to_char(now(),'YYMMDD')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
 v_invoice:='INV-'||to_char(now(),'YYMMDD')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)); v_pay:=case when p_payment_method='demo' then 'paid' else 'pending' end;
 insert into public.bookings(booking_code,user_id,room_id,check_in,check_out,number_of_guests,guest_name,guest_email,guest_phone,special_requests,room_rate_snapshot,nights,subtotal,discount,tax_rate_snapshot,tax_amount,total_amount,booking_status,payment_status,payment_method)
 values(v_code,v_user,p_room_id,p_check_in,p_check_out,p_number_of_guests,trim(p_guest_name),lower(trim(p_guest_email)),trim(p_guest_phone),nullif(trim(p_special_requests),''),v_room.price_per_night,v_nights,v_subtotal,0,v_tax,v_tax_amount,v_total,'confirmed',v_pay,p_payment_method) returning id into v_id;
 insert into public.invoices(invoice_number,booking_id,subtotal,discount,tax_rate,tax_amount,total_amount) values(v_invoice,v_id,v_subtotal,0,v_tax,v_tax_amount,v_total);
 return jsonb_build_object('booking_id',v_id,'booking_code',v_code,'invoice_number',v_invoice,'nights',v_nights,'subtotal',v_subtotal,'tax_amount',v_tax_amount,'total_amount',v_total,'payment_status',v_pay);
end $$;
revoke all on function public.create_booking(uuid,date,date,integer,text,text,text,text,text) from public;
grant execute on function public.create_booking(uuid,date,date,integer,text,text,text,text,text) to authenticated;

-- Return only room identifiers for occupied dates. No guest or booking data is exposed publicly.
create or replace function public.unavailable_room_ids(p_check_in date,p_check_out date) returns table(room_id uuid)
language plpgsql stable security definer set search_path=public as $$
begin
 if p_check_in is null or p_check_out is null or p_check_in<current_date or p_check_out<=p_check_in then raise exception 'Choose valid future check-in and check-out dates'; end if;
 return query select distinct b.room_id from public.bookings b where b.booking_status<>'cancelled' and b.check_in<p_check_out and b.check_out>p_check_in;
end $$;
revoke all on function public.unavailable_room_ids(date,date) from public;
grant execute on function public.unavailable_room_ids(date,date) to anon,authenticated;

create or replace function public.cancel_booking(p_booking_id uuid) returns void language plpgsql security definer set search_path=public as $$
declare b public.bookings%rowtype;
begin select * into b from public.bookings where id=p_booking_id for update;
 if not found or (b.user_id<>auth.uid() and not public.is_admin()) then raise exception 'Booking not found'; end if;
 if b.booking_status<>'confirmed' or b.check_in<=current_date then raise exception 'Only future confirmed bookings can be cancelled'; end if;
 update public.bookings set booking_status='cancelled' where id=p_booking_id;
end $$;
revoke all on function public.cancel_booking(uuid) from public;
grant execute on function public.cancel_booking(uuid) to authenticated;

create or replace function public.admin_set_booking_status(p_booking_id uuid,p_new_status text) returns void language plpgsql security definer set search_path=public as $$
declare b public.bookings%rowtype;
begin if not public.is_admin() then raise exception 'Admin access required'; end if;
 select * into b from public.bookings where id=p_booking_id for update;
 if not found then raise exception 'Booking not found'; end if;
 if p_new_status not in ('confirmed','checked_in','checked_out','cancelled') then raise exception 'Invalid booking status'; end if;
 if p_new_status=b.booking_status then return; end if;
 if b.booking_status='confirmed' and p_new_status in ('checked_in','cancelled') then
   if p_new_status='checked_in' and (b.check_in>current_date or b.check_out<current_date) then raise exception 'This reservation is outside its check-in dates'; end if;
   if p_new_status='cancelled' and b.check_in<=current_date then raise exception 'Past or current stays cannot be cancelled here'; end if;
 elsif b.booking_status='checked_in' and p_new_status='checked_out' then null;
 else raise exception 'Invalid booking status transition'; end if;
 update public.bookings set booking_status=p_new_status where id=p_booking_id;
end $$;
revoke all on function public.admin_set_booking_status(uuid,text) from public;
grant execute on function public.admin_set_booking_status(uuid,text) to authenticated;
