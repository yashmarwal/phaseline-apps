-- Gym app schema. Every table carries gym_id; every query is scoped by it.
create extension if not exists pgcrypto;

create table if not exists gyms (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  logo bytea,
  logo_type text,
  address text,
  timings text,
  gst_number text,
  member_prefix text not null,
  plan_months int[] not null default '{1,3,6,12}',
  theme text not null default 'ember',
  accent text,
  member_counter int not null default 1000,
  created_at timestamptz not null default now()
);

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  email text not null unique,
  name text not null,
  password_hash text not null,
  role text not null check (role in ('owner', 'front_desk')),
  created_at timestamptz not null default now()
);

create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  number text not null,
  name text not null,
  phone text not null,
  email text,
  dob date,
  address text,
  plan text,
  last_amount int,
  due_date date,
  joined_at date not null default (now() at time zone 'Asia/Kolkata')::date,
  status text not null default 'active' check (status in ('active', 'paused', 'left')),
  notes text,
  photo bytea not null,
  photo_type text not null default 'image/webp',
  created_at timestamptz not null default now(),
  unique (gym_id, number)
);
create index if not exists members_gym_due on members (gym_id, due_date);
create index if not exists members_gym_phone on members (gym_id, phone);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  amount int not null check (amount > 0),
  method text not null check (method in ('upi', 'cash', 'manual')),
  months int not null check (months in (1, 3, 6, 12)),
  paid_at timestamptz not null default now(),
  created_by uuid references users(id) on delete set null
);
create index if not exists payments_gym_paid on payments (gym_id, paid_at);
create index if not exists payments_member on payments (member_id);

create table if not exists trials (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  name text not null,
  phone text not null,
  email text,
  shift text not null,
  status text not null default 'new' check (status in ('new', 'converted')),
  member_id uuid references members(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (gym_id, phone)
);

create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  spent_on date not null,
  category text not null,
  note text,
  amount int not null check (amount > 0),
  created_by uuid references users(id) on delete set null
);
create index if not exists expenses_gym_date on expenses (gym_id, spent_on);

create table if not exists audit_log (
  id bigserial primary key,
  gym_id uuid not null references gyms(id) on delete cascade,
  user_id uuid references users(id) on delete set null,
  action text not null,
  details jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_gym_time on audit_log (gym_id, created_at desc);

create table if not exists email_log (
  id bigserial primary key,
  gym_id uuid references gyms(id) on delete cascade,
  to_email text not null,
  subject text not null,
  body text not null,
  sent boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  endpoint text not null unique,
  keys jsonb not null
);

create table if not exists rate_limits (
  key text primary key,
  hits int not null default 0,
  window_start timestamptz not null default now()
);

-- one row per (gym, job, period) so cron jobs never run twice for the same day, week or year
create table if not exists job_runs (
  gym_id uuid not null references gyms(id) on delete cascade,
  job text not null,
  period text not null,
  ran_at timestamptz not null default now(),
  primary key (gym_id, job, period)
);

-- photo version, so a replaced photo gets a new URL and the browser cache never shows the old one
alter table members add column if not exists photo_v int not null default 1;

-- 96px copy of the photo for lists, so a list of 50 members loads about 100 KB instead of 3 MB
alter table members add column if not exists thumb bytea;

-- bumped when a password is reset, which ends every session that user already has open
alter table users add column if not exists session_v int not null default 1;

-- one-time links to set a new password. Only a hash of the link is stored; each link works once and expires in an hour
create table if not exists password_resets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists password_resets_user on password_resets (user_id);

-- sign-ups waiting for the emailed 6-digit code. The gym and login are only created once the code is right.
-- Only a hash of the code is kept; it expires in 10 minutes and 5 wrong tries end it.
create table if not exists signup_otps (
  email text primary key,
  gym_name text not null,
  owner_name text not null,
  member_prefix text not null,
  password_hash text not null,
  code_hash text not null,
  attempts int not null default 0,
  expires_at timestamptz not null,
  sent_at timestamptz not null default now()
);

-- log ins waiting for the emailed 6-digit code (the password was already right). Same rules as signup_otps: only a hash is kept,
-- it expires in 10 minutes and 5 wrong tries end it. One row per person, replaced by each new code.
create table if not exists login_otps (
  user_id uuid primary key references users(id) on delete cascade,
  code_hash text not null,
  attempts int not null default 0,
  expires_at timestamptz not null,
  sent_at timestamptz not null default now()
);

-- billing (Razorpay subscription). rz_status is Razorpay's own word for the state; 'none' means never subscribed.
alter table gyms add column if not exists plan_prices jsonb not null default '{}'; -- the owner's price per plan length, e.g. {"1": 1500, "12": 12000}; the payment form starts from it and can be edited
alter table gyms add column if not exists logo_v int not null default 1; -- goes up each time the logo is replaced, so browsers and the CDN fetch the new picture
alter table gyms add column if not exists rz_subscription_id text unique;
alter table gyms add column if not exists rz_status text not null default 'none';
alter table gyms add column if not exists rz_current_end timestamptz;   -- end of the period already paid for
alter table gyms add column if not exists rz_short_url text;            -- Razorpay's page where the owner can fix a failed payment
alter table gyms add column if not exists rz_paid_count int not null default 0;
alter table gyms add column if not exists rz_started_at timestamptz;
alter table gyms add column if not exists rz_synced_at timestamptz;

-- every Razorpay webhook we handled, so a repeated delivery is recognised
create table if not exists billing_events (
  event_id text primary key,
  type text not null,
  gym_id uuid references gyms(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Razorpay keeps a cancelled-at-period-end subscription "active" and flags that it will end; we keep that flag
alter table gyms add column if not exists rz_ending boolean not null default false;

-- data lifecycle -------------------------------------------------------------------------------------------------------
-- "Delete my account": the gym is switched off for 30 days (the owner can restore it), then erased.
alter table gyms add column if not exists deletion_requested_at timestamptz;
-- Spotter AI questions (names and numbers masked) may be used by Phaseline to improve Spotter AI. The owner can switch this off.
alter table gyms add column if not exists share_questions boolean not null default true;
-- free-trial requests: when one became a member, and whether the owner chose to keep an old one
alter table trials add column if not exists converted_at timestamptz;
alter table trials add column if not exists kept boolean not null default false;
-- Masked questions waiting to be emailed to Phaseline. No gym, no user, no member: nothing here points back to anyone. Deleted once sent.
create table if not exists spotter_questions (
  id bigserial primary key,
  question text not null,
  created_at timestamptz not null default now()
);
-- the owner chose to keep a member whose fee has been unpaid for months: do not ask again until this day
alter table members add column if not exists keep_until date;

-- Row level security. The app connects with its own database login (the table owner, which skips these rules) and never uses the
-- Supabase public key. Turning RLS on with no policies means the public Data API roles (anon, authenticated) can read and change nothing.
do $$
declare t text;
begin
  foreach t in array array['gyms','users','members','payments','trials','expenses','audit_log','email_log','push_subscriptions','rate_limits','job_runs','password_resets','signup_otps','login_otps','billing_events','spotter_questions']
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on all tables in schema public from anon;
    revoke all on all sequences in schema public from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on all tables in schema public from authenticated;
    revoke all on all sequences in schema public from authenticated;
  end if;
end $$;
