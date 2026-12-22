-- MEbelON production schema
-- Apply in Supabase SQL editor or with `supabase db push`.
-- Security model: RLS is the boundary; repository client checks are only UX.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.app_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select role from public.profiles where id = auth.uid()), 'anon');
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'master')
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles (auth users -> profiles, role managed by admin SQL only)
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'customer' check (role in ('customer', 'master', 'admin')),
  full_name text not null default '',
  phone text not null default '',
  address text not null default '',
  avatar_url text not null default '',
  preferred_language text not null default 'ru' check (preferred_language in ('ru', 'tj', 'en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Catalog & content
-- ---------------------------------------------------------------------------

create table public.categories (
  id text primary key,
  slug text not null unique,
  name jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  description jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  icon text not null default 'grid-outline',
  cover_url text not null default '',
  calculator_type text not null default 'wardrobe' check (calculator_type in ('wardrobe', 'kitchen', 'cabinet', 'shelving', 'desk')),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.products (
  id text primary key,
  category_id text not null references public.categories(id) on delete restrict,
  slug text not null unique,
  name jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  description jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  images jsonb not null default '[]'::jsonb,
  material_ids jsonb not null default '[]'::jsonb,
  colors jsonb not null default '[]'::jsonb,
  width_cm numeric(10, 2) not null default 0 check (width_cm >= 0),
  height_cm numeric(10, 2) not null default 0 check (height_cm >= 0),
  depth_cm numeric(10, 2) not null default 0 check (depth_cm >= 0),
  starting_price numeric(12, 2) not null default 0 check (starting_price >= 0),
  customization_options jsonb not null default '[]'::jsonb,
  is_featured boolean not null default false,
  is_popular boolean not null default false,
  is_active boolean not null default true,
  discount_percent integer not null default 0 check (discount_percent between 0 and 90),
  created_at timestamptz not null default now()
);
create index products_category_idx on public.products(category_id);

create table public.materials (
  id text primary key,
  name jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  kind text not null default 'board' check (kind in ('board', 'edge')),
  price_per_unit numeric(12, 2) not null default 0 check (price_per_unit >= 0),
  sheet_width_mm numeric(10, 2) not null default 0 check (sheet_width_mm >= 0),
  sheet_height_mm numeric(10, 2) not null default 0 check (sheet_height_mm >= 0),
  thickness_mm numeric(10, 2) not null default 0 check (thickness_mm >= 0),
  color_hex text not null default '#CCCCCC',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.calculator_config (
  id integer primary key default 1 check (id = 1),
  currency text not null default 'TJS' check (currency = 'TJS'),
  sheet_waste_percent numeric(6, 2) not null default 15 check (sheet_waste_percent >= 0),
  edge_waste_percent numeric(6, 2) not null default 10 check (edge_waste_percent >= 0),
  labor_rate_per_m2 numeric(12, 2) not null default 220 check (labor_rate_per_m2 >= 0),
  edge_banding_rate_per_m numeric(12, 2) not null default 25 check (edge_banding_rate_per_m >= 0),
  installation_rate_per_m2 numeric(12, 2) not null default 120 check (installation_rate_per_m2 >= 0),
  installation_fixed numeric(12, 2) not null default 250 check (installation_fixed >= 0),
  manufacturing_overhead_percent numeric(6, 2) not null default 12 check (manufacturing_overhead_percent >= 0),
  target_margin_percent numeric(6, 2) not null default 25 check (target_margin_percent >= 0 and target_margin_percent < 100),
  hardware_tiers jsonb not null default '[]'::jsonb,
  accessories jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create trigger calculator_config_updated_at
before update on public.calculator_config
for each row execute function public.set_updated_at();

create table public.business_settings (
  id integer primary key default 1 check (id = 1),
  brand_name text not null default 'NOVA MEBEL',
  city text not null default '',
  country text not null default '',
  landmark jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  address jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  currency text not null default 'TJS' check (currency = 'TJS'),
  phone text not null default '',
  whatsapp text not null default '',
  telegram text not null default '',
  instagram text not null default '',
  email text not null default '',
  working_hours jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  about jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  updated_at timestamptz not null default now()
);

create trigger business_settings_updated_at
before update on public.business_settings
for each row execute function public.set_updated_at();

create table public.banners (
  id text primary key,
  title jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  subtitle jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  image_url text not null default '',
  cta_label jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  cta_target text not null default '/catalog',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Team, customers, orders
-- ---------------------------------------------------------------------------

create table public.masters (
  id text primary key,
  name text not null,
  specialization jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  experience_years integer not null default 0 check (experience_years >= 0),
  bio jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  photo_url text not null default '',
  phone text not null default '',
  whatsapp text not null default '',
  telegram text not null default '',
  instagram text not null default '',
  completed_projects integer not null default 0 check (completed_projects >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.customers (
  id text primary key,
  profile_id uuid references public.profiles(id) on delete set null,
  full_name text not null default '',
  phone text not null default '',
  address text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index customers_profile_idx on public.customers(profile_id);
create index customers_phone_idx on public.customers(phone);

create sequence public.order_number_seq;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id text not null references public.customers(id) on delete restrict,
  profile_id uuid references public.profiles(id) on delete set null,
  customer_name text not null default '',
  customer_phone text not null default '',
  customer_address text not null default '',
  description text not null default '',
  category_id text references public.categories(id) on delete set null,
  product_id text references public.products(id) on delete set null,
  measurements jsonb,
  specs jsonb,
  estimated_price numeric(12, 2) check (estimated_price is null or estimated_price >= 0),
  final_price numeric(12, 2) check (final_price is null or final_price >= 0),
  advance_payment numeric(12, 2) not null default 0 check (advance_payment >= 0),
  production_deadline timestamptz,
  installation_date timestamptz,
  status text not null default 'new' check (status in ('new', 'consultation', 'measurement', 'design_approval', 'production', 'ready', 'installation', 'completed')),
  source text not null default 'catalog' check (source in ('catalog', 'builder', 'calculator', 'admin', 'manual')),
  comments text not null default '',
  attachments jsonb not null default '[]'::jsonb,
  assigned_master_id text references public.masters(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_profile_idx on public.orders(profile_id);
create index orders_customer_idx on public.orders(customer_id);
create index orders_status_idx on public.orders(status);
create index orders_created_idx on public.orders(created_at desc);

create table public.order_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  method text not null check (method in ('cash', 'card', 'transfer')),
  note text not null default '',
  paid_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null
);
create index order_payments_order_idx on public.order_payments(order_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status text,
  to_status text not null,
  changed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_status_history_order_idx on public.order_status_history(order_id);

create table public.portfolio_projects (
  id text primary key,
  title jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  description jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  category_id text not null references public.categories(id) on delete restrict,
  images jsonb not null default '[]'::jsonb,
  materials jsonb not null default '[]'::jsonb,
  width_cm numeric(10, 2) not null default 0 check (width_cm >= 0),
  height_cm numeric(10, 2) not null default 0 check (height_cm >= 0),
  depth_cm numeric(10, 2) not null default 0 check (depth_cm >= 0),
  approximate_price numeric(12, 2) not null default 0 check (approximate_price >= 0),
  completed_at timestamptz not null default now(),
  master_id text references public.masters(id) on delete set null,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);
create index portfolio_category_idx on public.portfolio_projects(category_id);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  customer_name text not null default '',
  rating integer not null check (rating between 1 and 5),
  text text not null check (char_length(text) between 10 and 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);
create index reviews_profile_idx on public.reviews(profile_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  role_target text check (role_target is null or role_target in ('customer', 'master', 'admin')),
  type text not null check (type in ('new_order', 'status', 'payment', 'offer', 'system')),
  title jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  body jsonb not null default '{"ru":"","tj":"","en":""}'::jsonb,
  order_id uuid references public.orders(id) on delete cascade,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);

create table public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id text not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table public.calculations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  input jsonb not null,
  result jsonb not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index calculations_user_idx on public.calculations(user_id, updated_at desc);

create trigger calculations_updated_at
before update on public.calculations
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Order triggers: numbering, history, notifications, payment totals
-- ---------------------------------------------------------------------------

create or replace function public.set_order_number()
returns trigger
language plpgsql
as $$
begin
  if new.order_number is null or btrim(new.order_number) = '' then
    new.order_number := 'NM-' || to_char(now(), 'YY') || '-' || lpad(nextval('public.order_number_seq')::text, 4, '0');
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger orders_set_number
before insert on public.orders
for each row execute function public.set_order_number();

create or replace function public.handle_order_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  short_desc text;
begin
  insert into public.order_status_history (order_id, from_status, to_status, changed_by)
  values (new.id, null, new.status, auth.uid());

  short_desc := left(new.description, 70);
  insert into public.notifications (user_id, role_target, type, title, body, order_id, is_read)
  select
    p.id,
    null,
    'new_order',
    jsonb_build_object('ru', 'Новая заявка', 'tj', 'Дархости нав', 'en', 'New request'),
    jsonb_build_object(
      'ru', 'Заказ ' || new.order_number || ': ' || short_desc,
      'tj', 'Фармоиши ' || new.order_number || ': ' || short_desc,
      'en', 'Order ' || new.order_number || ': ' || short_desc
    ),
    new.id,
    false
  from public.profiles p
  where p.role in ('admin', 'master');

  return new;
end;
$$;

create trigger orders_created_after
after insert on public.orders
for each row execute function public.handle_order_created();

create or replace function public.handle_order_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  st jsonb;
begin
  if new.status is distinct from old.status then
    insert into public.order_status_history (order_id, from_status, to_status, changed_by)
    values (new.id, old.status, new.status, auth.uid());

    if new.profile_id is not null then
      st := case new.status
        when 'new' then jsonb_build_object('ru', 'Новая заявка', 'tj', 'Дархости нав', 'en', 'New request')
        when 'consultation' then jsonb_build_object('ru', 'Консультация', 'tj', 'Машварат', 'en', 'Consultation')
        when 'measurement' then jsonb_build_object('ru', 'Замер', 'tj', 'Андозагирӣ', 'en', 'Measurement')
        when 'design_approval' then jsonb_build_object('ru', 'Согласование проекта', 'tj', 'Тасдиқи лоиҳа', 'en', 'Design approval')
        when 'production' then jsonb_build_object('ru', 'Производство', 'tj', 'Истеҳсол', 'en', 'Production')
        when 'ready' then jsonb_build_object('ru', 'Готово', 'tj', 'Тайёр', 'en', 'Ready')
        when 'installation' then jsonb_build_object('ru', 'Монтаж', 'tj', 'Насб', 'en', 'Installation')
        when 'completed' then jsonb_build_object('ru', 'Завершён', 'tj', 'Анҷомёфта', 'en', 'Completed')
      end;
      insert into public.notifications (user_id, role_target, type, title, body, order_id, is_read)
      values (
        new.profile_id,
        null,
        'status',
        jsonb_build_object('ru', 'Статус заказа обновлён', 'tj', 'Ҳолати фармоиш навсозӣ шуд', 'en', 'Order status updated'),
        jsonb_build_object(
          'ru', 'Заказ ' || new.order_number || ': ' || (st ->> 'ru'),
          'tj', 'Фармоиши ' || new.order_number || ': ' || (st ->> 'tj'),
          'en', 'Order ' || new.order_number || ': ' || (st ->> 'en')
        ),
        new.id,
        false
      );
    end if;
  end if;
  return new;
end;
$$;

create trigger orders_status_after
after update of status on public.orders
for each row execute function public.handle_order_status_change();

create or replace function public.set_order_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger orders_updated_at
before update on public.orders
for each row execute function public.set_order_updated_at();

create or replace function public.validate_order_payment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_final numeric;
  v_paid numeric;
begin
  select final_price into v_final from public.orders where id = new.order_id for update;
  if not found then
    raise exception 'not_found';
  end if;
  if v_final is null then
    raise exception 'final_price_required';
  end if;
  if new.amount is null or new.amount <= 0 then
    raise exception 'invalid_amount';
  end if;
  select coalesce(sum(amount), 0) into v_paid
  from public.order_payments
  where order_id = new.order_id and id <> new.id;
  if v_paid + new.amount > v_final + 0.01 then
    raise exception 'payment_exceeds';
  end if;
  return new;
end;
$$;

create trigger order_payments_validate
before insert or update on public.order_payments
for each row execute function public.validate_order_payment();

create or replace function public.sync_order_paid()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order uuid;
begin
  v_order := coalesce(new.order_id, old.order_id);
  update public.orders
  set advance_payment = (
        select coalesce(sum(amount), 0) from public.order_payments where order_id = v_order
      ),
      updated_at = now()
  where id = v_order;
  return null;
end;
$$;

create trigger order_payments_sync
after insert or update or delete on public.order_payments
for each row execute function public.sync_order_paid();

create or replace function public.validate_review()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where id = new.order_id;
  if not found or v_order.profile_id is distinct from new.profile_id then
    raise exception 'not_found';
  end if;
  if v_order.status <> 'completed' then
    raise exception 'order_not_completed';
  end if;
  if exists (select 1 from public.reviews where order_id = new.order_id) then
    raise exception 'review_exists';
  end if;
  if new.rating < 1 or new.rating > 5 then
    raise exception 'invalid_rating';
  end if;
  if char_length(btrim(new.text)) < 10 or char_length(new.text) > 1000 then
    raise exception 'review_too_short';
  end if;
  return new;
end;
$$;

create trigger reviews_validate
before insert on public.reviews
for each row execute function public.validate_review();

-- ---------------------------------------------------------------------------
-- RPC: broadcast an offer to every customer account
-- ---------------------------------------------------------------------------

create or replace function public.broadcast_offer(p_title jsonb, p_body jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted integer;
begin
  if not public.is_admin() then
    raise exception 'not_authorized';
  end if;
  insert into public.notifications (user_id, role_target, type, title, body, order_id, is_read)
  select p.id, null, 'offer', p_title, p_body, null, false
  from public.profiles p
  where p.role = 'customer';
  get diagnostics inserted = row_count;
  return inserted;
end;
$$;

revoke all on function public.broadcast_offer(jsonb, jsonb) from public, anon;
grant execute on function public.broadcast_offer(jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Table grants (RLS below narrows every row; profiles update columns are limited)
-- ---------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;
grant select on public.categories, public.products, public.materials, public.calculator_config, public.business_settings, public.banners, public.masters, public.portfolio_projects, public.reviews, public.profiles to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.materials enable row level security;
alter table public.calculator_config enable row level security;
alter table public.business_settings enable row level security;
alter table public.banners enable row level security;
alter table public.masters enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_payments enable row level security;
alter table public.order_status_history enable row level security;
alter table public.portfolio_projects enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;
alter table public.favorites enable row level security;
alter table public.calculations enable row level security;

-- Profiles: own row read/update, staff read all. Role/language columns are protected by column grants.
create policy profiles_select on public.profiles
for select to authenticated
using (id = auth.uid() or public.is_staff());

create policy profiles_update_own on public.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

revoke update on public.profiles from authenticated;
grant update (full_name, phone, address, avatar_url, preferred_language) on public.profiles to authenticated;

-- Public content: anyone can read; only admin can write.
create policy categories_public_read on public.categories for select to anon, authenticated using (true);
create policy categories_admin_write on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy products_public_read on public.products for select to anon, authenticated using (is_active or public.is_staff());
create policy products_admin_write on public.products for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy materials_public_read on public.materials for select to anon, authenticated using (true);
create policy materials_admin_write on public.materials for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy calculator_config_public_read on public.calculator_config for select to anon, authenticated using (true);
create policy calculator_config_admin_write on public.calculator_config for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy business_settings_public_read on public.business_settings for select to anon, authenticated using (true);
create policy business_settings_admin_write on public.business_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy banners_public_read on public.banners for select to anon, authenticated using (is_active or public.is_staff());
create policy banners_admin_write on public.banners for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy masters_public_read on public.masters for select to anon, authenticated using (is_active or public.is_staff());
create policy masters_admin_write on public.masters for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy portfolio_public_read on public.portfolio_projects for select to anon, authenticated using (is_published or public.is_staff());
create policy portfolio_admin_write on public.portfolio_projects for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Customers: staff manage all; a customer sees and edits only their own customer record.
create policy customers_select on public.customers
for select to authenticated
using (public.is_staff() or profile_id = auth.uid());

create policy customers_insert on public.customers
for insert to authenticated
with check (public.is_staff() or profile_id = auth.uid());

create policy customers_update on public.customers
for update to authenticated
using (public.is_staff() or profile_id = auth.uid())
with check (public.is_staff() or profile_id = auth.uid());

create policy customers_delete on public.customers
for delete to authenticated
using (public.is_admin());

-- Orders: staff see and edit all; customers see their own and may create a new request only.
create policy orders_select on public.orders
for select to authenticated
using (public.is_staff() or profile_id = auth.uid());

create policy orders_insert on public.orders
for insert to authenticated
with check (
  public.is_staff()
  or (
    profile_id = auth.uid()
    and status = 'new'
    and final_price is null
    and advance_payment = 0
    and exists (
      select 1 from public.customers c
      where c.id = customer_id and c.profile_id = auth.uid()
    )
  )
);

create policy orders_update_staff on public.orders
for update to authenticated
using (public.is_staff())
with check (public.is_staff());

create policy orders_delete_admin on public.orders
for delete to authenticated
using (public.is_admin());

-- Payments: visible to staff and the order owner; recorded by staff; corrected by admin.
create policy order_payments_select on public.order_payments
for select to authenticated
using (
  public.is_staff()
  or exists (select 1 from public.orders o where o.id = order_id and o.profile_id = auth.uid())
);

create policy order_payments_insert_staff on public.order_payments
for insert to authenticated
with check (public.is_staff());

create policy order_payments_update_admin on public.order_payments
for update to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy order_payments_delete_admin on public.order_payments
for delete to authenticated
using (public.is_admin());

-- Status history: read-only for clients, appended by triggers/security definer functions.
create policy order_history_select on public.order_status_history
for select to authenticated
using (
  public.is_staff()
  or exists (select 1 from public.orders o where o.id = order_id and o.profile_id = auth.uid())
);

create policy order_history_insert_staff on public.order_status_history
for insert to authenticated
with check (public.is_staff());

create policy order_history_delete_admin on public.order_status_history
for delete to authenticated
using (public.is_admin());

-- Reviews: public sees approved; customers see their own; staff moderates; admin deletes.
create policy reviews_select on public.reviews
for select to anon, authenticated
using (status = 'approved' or profile_id = auth.uid() or public.is_staff());

create policy reviews_insert_customer on public.reviews
for insert to authenticated
with check (public.app_role() = 'customer' and profile_id = auth.uid() and status = 'pending');

create policy reviews_update_staff on public.reviews
for update to authenticated
using (public.is_staff())
with check (public.is_staff());

create policy reviews_delete_admin on public.reviews
for delete to authenticated
using (public.is_admin());

-- Notifications: every row belongs to one profile. Inserts happen via triggers/RPC or staff reminders.
create policy notifications_select_own on public.notifications
for select to authenticated
using (user_id = auth.uid());

create policy notifications_update_own on public.notifications
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy notifications_insert_staff on public.notifications
for insert to authenticated
with check (public.is_staff() and user_id is not null);

-- Favorites & calculations: strictly private to the owner.
create policy favorites_own on public.favorites
for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy calculations_own on public.calculations
for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Storage buckets and policies
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values
  ('product-images', 'product-images', true),
  ('portfolio', 'portfolio', true),
  ('avatars', 'avatars', true),
  ('order-attachments', 'order-attachments', false)
on conflict (id) do nothing;

drop policy if exists media_public_read on storage.objects;
create policy media_public_read on storage.objects
for select to anon, authenticated
using (bucket_id in ('product-images', 'portfolio', 'avatars'));

drop policy if exists order_attachments_read on storage.objects;
create policy order_attachments_read on storage.objects
for select to authenticated
using (
  bucket_id = 'order-attachments'
  and (public.is_staff() or (storage.foldername(name))[1] = auth.uid()::text)
);

drop policy if exists media_admin_insert on storage.objects;
create policy media_admin_insert on storage.objects
for insert to authenticated
with check (bucket_id in ('product-images', 'portfolio') and public.is_admin());

drop policy if exists own_folder_insert on storage.objects;
create policy own_folder_insert on storage.objects
for insert to authenticated
with check (
  bucket_id in ('avatars', 'order-attachments')
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists media_admin_update on storage.objects;
create policy media_admin_update on storage.objects
for update to authenticated
using (bucket_id in ('product-images', 'portfolio') and public.is_admin())
with check (bucket_id in ('product-images', 'portfolio') and public.is_admin());

drop policy if exists own_folder_update on storage.objects;
create policy own_folder_update on storage.objects
for update to authenticated
using (
  bucket_id in ('avatars', 'order-attachments')
  and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text)
)
with check (
  bucket_id in ('avatars', 'order-attachments')
  and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text)
);

drop policy if exists media_admin_delete on storage.objects;
create policy media_admin_delete on storage.objects
for delete to authenticated
using (bucket_id in ('product-images', 'portfolio') and public.is_admin());

drop policy if exists own_folder_delete on storage.objects;
create policy own_folder_delete on storage.objects
for delete to authenticated
using (
  bucket_id in ('avatars', 'order-attachments')
  and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text)
);

-- ---------------------------------------------------------------------------
-- Baseline reference data (no demo products, orders or accounts)
-- ---------------------------------------------------------------------------

insert into public.calculator_config (
  id, currency, sheet_waste_percent, edge_waste_percent, labor_rate_per_m2, edge_banding_rate_per_m,
  installation_rate_per_m2, installation_fixed, manufacturing_overhead_percent, target_margin_percent,
  hardware_tiers, accessories
) values (
  1, 'TJS', 15, 10, 220, 25, 120, 250, 12, 25,
  '[
    {"id":"economy","name":{"ru":"Эконом","tj":"Иқтисодӣ","en":"Economy"},"perDoor":90,"perDrawer":180,"perShelf":15},
    {"id":"standard","name":{"ru":"Стандарт","tj":"Стандарт","en":"Standard"},"perDoor":160,"perDrawer":280,"perShelf":20},
    {"id":"premium","name":{"ru":"Премиум","tj":"Премиум","en":"Premium"},"perDoor":320,"perDrawer":520,"perShelf":30}
  ]'::jsonb,
  '[
    {"id":"lighting","name":{"ru":"Подсветка","tj":"Равшанӣ","en":"Lighting"},"price":650,"unit":"fixed"},
    {"id":"soft-close","name":{"ru":"Доводчики","tj":"Ҳаракати нарм","en":"Soft close"},"price":120,"unit":"per_door"},
    {"id":"organizer","name":{"ru":"Органайзер для ящиков","tj":"Ташкилкунандаи ҷевоҳо","en":"Drawer organizer"},"price":450,"unit":"per_drawer"},
    {"id":"mirror","name":{"ru":"Зеркальная вставка","tj":"Қисми оина","en":"Mirror insert"},"price":1400,"unit":"per_m2"}
  ]'::jsonb
)
on conflict (id) do nothing;

insert into public.business_settings (
  id, brand_name, city, country, landmark, address, currency, phone, whatsapp, telegram, instagram, email, working_hours, about
) values (
  1, 'NOVA MEBEL', 'Худжанд', 'Таджикистан',
  '{"ru":"Худжанд, район Старой автовокзала, мебельный цех","tj":"Хуҷанд, назди вокзали кӯҳнаи автобус, цехи мебел","en":"Khujand, Old Bus Station area, furniture workshop"}'::jsonb,
  '{"ru":"Худжанд, ул. Старой автовокзал, мебельный цех NOVA MEBEL","tj":"Хуҷанд, кӯчаи вокзали кӯҳнаи автобус, цехи мебели NOVA MEBEL","en":"Khujand, Old Bus Station street, NOVA MEBEL furniture workshop"}'::jsonb,
  'TJS', '+992 92 777 55 44', '+992927775544', 'https://t.me/novamebel', 'https://instagram.com/novamebel', 'hello@novamebel.tj',
  '{"ru":"Пн–Сб: 09:00–19:00, Вс: по договорённости","tj":"Дш–Шн: 09:00–19:00, Яш: бо мувофиқа","en":"Mon–Sat: 09:00–19:00, Sun: by appointment"}'::jsonb,
  '{"ru":"NOVA MEBEL — мебельная мастерская в Худжанде. Проектируем, изготавливаем и устанавливаем корпусную мебель по индивидуальным размерам.","tj":"NOVA MEBEL — устохонаи мебел дар Хуҷанд. Мебели корпусиро аз рӯи андозаҳои фардӣ тарҳрезӣ, истеҳсол ва насб мекунем.","en":"NOVA MEBEL is a furniture workshop in Khujand. We design, build and install made-to-measure cabinet furniture."}'::jsonb
)
on conflict (id) do nothing;

insert into public.materials (id, name, kind, price_per_unit, sheet_width_mm, sheet_height_mm, thickness_mm, color_hex, is_active, sort_order)
values
  ('mat-board-white', '{"ru":"ЛДСП Белый","tj":"ЛДСП Сафед","en":"White LDSP"}'::jsonb, 'board', 280, 2800, 2070, 16, '#F2EFE8', true, 1),
  ('mat-board-oak', '{"ru":"ЛДСП Дуб Сонома","tj":"ЛДСП Булбули Сонома","en":"Sonoma Oak LDSP"}'::jsonb, 'board', 320, 2800, 2070, 16, '#C9A77C', true, 2),
  ('mat-board-walnut', '{"ru":"ЛДСП Орех тёмный","tj":"ЛДСП Чормағзи торик","en":"Dark Walnut LDSP"}'::jsonb, 'board', 360, 2800, 2070, 16, '#6B4632', true, 3),
  ('mat-board-mdf', '{"ru":"МДФ под эмаль","tj":"МДФ бо эмал","en":"MDF for enamel"}'::jsonb, 'board', 520, 2800, 2070, 18, '#E9E4DB', true, 4),
  ('mat-board-ash', '{"ru":"МДФ шпон ясеня","tj":"МДФ фанер булбул","en":"Ash veneer MDF"}'::jsonb, 'board', 680, 2800, 2070, 18, '#D9C3A3', true, 5),
  ('mat-edge-pvc', '{"ru":"Кромка ПВХ 2 мм","tj":"Кромкаи ПВХ 2 мм","en":"PVC edge 2 mm"}'::jsonb, 'edge', 22, 0, 0, 2, '#D9D4CA', true, 6),
  ('mat-edge-abs', '{"ru":"Кромка ABS 2 мм","tj":"Кромкаи ABS 2 мм","en":"ABS edge 2 mm"}'::jsonb, 'edge', 38, 0, 0, 2, '#C9B28E', true, 7)
on conflict (id) do nothing;

insert into public.categories (id, slug, name, description, icon, cover_url, calculator_type, sort_order, is_active)
values
  ('cat-kitchens', 'kitchens', '{"ru":"Кухни","tj":"Ошхонаҳо","en":"Kitchens"}'::jsonb, '{"ru":"Прямые и угловые кухни по вашим размерам","tj":"Ошхонаҳои рост ва кунҷӣ аз рӯи андозаи шумо","en":"Straight and corner kitchens made to measure"}'::jsonb, 'restaurant-outline', '', 'kitchen', 1, true),
  ('cat-wardrobes', 'wardrobes', '{"ru":"Шкафы","tj":"Шкафҳо","en":"Wardrobes"}'::jsonb, '{"ru":"Распашные шкафы для спальни и прихожей","tj":"Шкафҳои дари кушода барои хобгоҳ ва даҳлез","en":"Hinged wardrobes for bedroom and hallway"}'::jsonb, 'file-tray-stacked-outline', '', 'wardrobe', 2, true),
  ('cat-sliding', 'sliding-wardrobes', '{"ru":"Шкафы-купе","tj":"Шкафҳои купе","en":"Sliding-door wardrobes"}'::jsonb, '{"ru":"Компактные шкафы с раздвижными дверями","tj":"Шкафҳои ҷамъоварӣ бо дарҳои лағжишӣ","en":"Compact wardrobes with sliding doors"}'::jsonb, 'albums-outline', '', 'wardrobe', 3, true),
  ('cat-bedrooms', 'bedrooms', '{"ru":"Спальни","tj":"Хонаҳои хоб","en":"Bedrooms"}'::jsonb, '{"ru":"Кровати, тумбы и системы хранения","tj":"Ҷойҳои хоб, тумбаҳо ва системаҳои нигоҳдорӣ","en":"Beds, bedside tables and storage systems"}'::jsonb, 'bed-outline', '', 'wardrobe', 4, true),
  ('cat-living', 'living-rooms', '{"ru":"Гостиные","tj":"Меҳмонхонаҳо","en":"Living rooms"}'::jsonb, '{"ru":"Стенки, тумбы и мебель для отдыха","tj":"Деворҳо, тумбаҳо ва мебели истироҳат","en":"Wall units, consoles and lounge furniture"}'::jsonb, 'tv-outline', '', 'cabinet', 5, true),
  ('cat-hallways', 'hallways', '{"ru":"Прихожие","tj":"Даҳлезҳо","en":"Hallways"}'::jsonb, '{"ru":"Практичные решения для входной зоны","tj":"Ҳалҳои амалӣ барои майдони даромадгоҳ","en":"Practical solutions for the entryway"}'::jsonb, 'business-outline', '', 'wardrobe', 6, true),
  ('cat-kids', 'kids', '{"ru":"Детская мебель","tj":"Мебели кӯдакона","en":"Children''s furniture"}'::jsonb, '{"ru":"Безопасная мебель для комнаты ребёнка","tj":"Мебели бехатар барои ҳуҷраи кӯдак","en":"Safe furniture for a child’s room"}'::jsonb, 'happy-outline', '', 'cabinet', 7, true),
  ('cat-office', 'office', '{"ru":"Офисная мебель","tj":"Мебели офисӣ","en":"Office furniture"}'::jsonb, '{"ru":"Столы, тумбы и шкафы для работы дома и в офисе","tj":"Мизҳо, тумбаҳо ва шкафҳо барои кор дар хона ва офис","en":"Desks, pedestals and cabinets for home and office"}'::jsonb, 'desktop-outline', '', 'desk', 8, true)
on conflict (id) do nothing;
