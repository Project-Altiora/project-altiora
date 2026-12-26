"""Numbered changes to the database after the original schema (see MIGRATIONS in pgstore.py).

Never edit a change that has shipped: add the next number instead.
"""

V2_ACCOUNTS_LISTINGS = """
alter table altiora_submissions
  add constraint altiora_submissions_status_check
  check (status in ('waiting', 'approved', 'rejected', 'replaced')) not valid;

create table altiora_member_history (
  id bigserial primary key,
  member_id text not null,
  record jsonb not null,
  action text not null,
  by text not null default '',
  at timestamptz not null default now()
);
create index altiora_member_history_member on altiora_member_history (member_id, id);

create table altiora_accounts (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,60}$'),
  member_id text not null unique,
  role text not null default 'member' check (role in ('member', 'editor', 'admin')),
  password_hash text,
  password_set timestamptz,
  totp_secret text,
  totp_on boolean not null default false,
  totp_last bigint,
  status text not null default 'active' check (status in ('active', 'suspended')),
  suspended_on timestamptz,
  suspended_reason text,
  created timestamptz not null default now()
);

create table altiora_account_links (
  fingerprint text primary key,
  account_id text not null references altiora_accounts (id) on delete cascade,
  created timestamptz not null default now(),
  expires timestamptz not null,
  used_on timestamptz,
  revoked boolean not null default false
);

create table altiora_sessions (
  fingerprint text primary key,
  account_id text not null references altiora_accounts (id) on delete cascade,
  created timestamptz not null default now(),
  expires timestamptz not null,
  last_seen timestamptz not null default now()
);
create index altiora_sessions_account on altiora_sessions (account_id);

create table altiora_login_attempts (
  id bigserial primary key,
  at timestamptz not null default now(),
  username text not null,
  ip_key text not null,
  ok boolean not null
);
create index altiora_login_attempts_user on altiora_login_attempts (username, at);
create index altiora_login_attempts_ip on altiora_login_attempts (ip_key, at);

create table altiora_listings (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  record jsonb not null,
  status text not null check (status in ('review', 'published', 'archived')),
  origin text not null check (origin in ('file', 'member', 'ai-import')),
  added_by text not null default '',
  verified_by text,
  verified_on date,
  next_check_by date,
  note text not null default '',
  version integer not null default 1,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index altiora_listings_status on altiora_listings (status);

create table altiora_listing_history (
  id bigserial primary key,
  listing_id text not null,
  version integer not null,
  record jsonb not null,
  status text not null,
  action text not null,
  by text not null default '',
  at timestamptz not null default now()
);
create index altiora_listing_history_listing on altiora_listing_history (listing_id, id);

create table altiora_reports (
  id bigserial primary key,
  at timestamptz not null default now(),
  kind text not null check (kind in ('profile', 'listing')),
  target text not null,
  reason text not null,
  ip_key text not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  closed_by text,
  closed_on timestamptz
);
create index altiora_reports_open on altiora_reports (status, at);
"""

V3_STATS = """
create table altiora_stats_events (
  id bigserial primary key,
  day date not null,
  hour smallint not null check (hour between 0 and 23),
  kind text not null check (kind ~ '^[a-z_]{2,20}$'),
  page text not null default '' check (length(page) <= 120),
  device text not null default '' check (device in ('', 'phone', 'tablet', 'desktop')),
  ref text not null default '' check (length(ref) <= 80),
  dims jsonb not null default '{}'::jsonb check (length(dims::text) <= 600),
  value integer
);
create index altiora_stats_events_day on altiora_stats_events (day);

create table altiora_stats_daily (
  day date not null,
  kind text not null,
  page text not null default '',
  device text not null default '',
  ref text not null default '',
  dims jsonb not null default '{}'::jsonb,
  value integer,
  count integer not null
);
create unique index altiora_stats_daily_key on altiora_stats_daily (day, kind, page, device, ref, dims, coalesce(value, -1));
create index altiora_stats_daily_kind on altiora_stats_daily (kind, day);
"""

V4_INBOX_CONTACT = """
create table altiora_notifications (
  id bigserial primary key,
  account_id text not null references altiora_accounts (id) on delete cascade,
  kind text not null check (kind in ('contact_request', 'profile_approved', 'profile_rejected', 'picture_approved',
                                     'picture_rejected', 'listing_recheck', 'reported', 'queue_waiting')),
  ref text not null default '' check (length(ref) <= 80),
  note text not null default '' check (length(note) <= 300),
  created timestamptz not null default now(),
  read_on timestamptz
);
create index altiora_notifications_account on altiora_notifications (account_id, id);

create table altiora_contact_requests (
  id bigserial primary key,
  member_id text not null,
  sender_name text not null check (length(sender_name) between 1 and 80),
  reply_email text not null check (length(reply_email) between 6 and 200),
  message text not null check (length(message) between 10 and 1000),
  status text not null default 'screening' check (status in ('screening', 'delivered', 'dropped', 'reported', 'deleted')),
  ip_key text not null,
  created timestamptz not null default now(),
  decided_by text,
  decided_on timestamptz
);
create index altiora_contact_requests_member on altiora_contact_requests (member_id, created);

alter table altiora_accounts add column contact_consent_on date;

alter table altiora_reports drop constraint altiora_reports_kind_check;
alter table altiora_reports add constraint altiora_reports_kind_check check (kind in ('profile', 'listing', 'contact'));
"""

V5_ADMIN_AREA = """
create table altiora_listing_drafts (
  id bigserial primary key,
  account_id text not null references altiora_accounts (id) on delete cascade,
  record jsonb not null default '{}'::jsonb check (length(record::text) <= 60000),
  sections jsonb not null default '[]'::jsonb,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index altiora_listing_drafts_account on altiora_listing_drafts (account_id, updated);

create table altiora_pending_members (
  id bigserial primary key,
  name text not null check (length(name) between 1 and 60),
  focus jsonb not null default '[]'::jsonb,
  source text not null default '' check (length(source) <= 120),
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'rejected')),
  member_id text,
  added_by text not null default '',
  created timestamptz not null default now(),
  decided_by text,
  decided_on timestamptz
);
create index altiora_pending_members_status on altiora_pending_members (status, id);

alter table altiora_listings drop constraint altiora_listings_origin_check;
alter table altiora_listings add constraint altiora_listings_origin_check
  check (origin in ('file', 'member', 'ai-import', 'input'));
"""

V6_TEAM_PLACES = """
create table altiora_team_places (
  member_id text primary key references altiora_members (id) on delete cascade,
  place integer not null check (place > 0),
  shown boolean not null
);
"""

V7_LISTING_HOLDS = """
alter table altiora_listings
  add column held_by text,
  add column held_on timestamptz,
  add column held_reason text not null default '';
update altiora_listings l set held_by = coalesce(nullif(h.by, ''), 'an editor'), held_on = h.at, held_reason = l.note
  from (select distinct on (listing_id) listing_id, id, by, at from altiora_listing_history
        where action = 'editor-hide' order by listing_id, id desc) h
  where h.listing_id = l.id and l.status = 'review' and not exists (
    select 1 from altiora_listing_history later where later.listing_id = l.id and later.id > h.id
      and (later.status = 'published' or later.action = 'editor-restore'));
"""

V8_DECISION_REASONS = """
alter table altiora_submissions add column reason text not null default '' check (length(reason) <= 300);
"""

V9_LONGER_NAMES = """
alter table altiora_pending_members drop constraint if exists altiora_pending_members_name_check;
alter table altiora_pending_members add constraint altiora_pending_members_name_check check (length(name) between 1 and 200);
alter table altiora_contact_requests drop constraint if exists altiora_contact_requests_sender_name_check;
alter table altiora_contact_requests add constraint altiora_contact_requests_sender_name_check check (length(sender_name) between 1 and 200);
"""

V10_TEAM_ROLES = """
create table altiora_team_roles (
  member_id text not null references altiora_members (id) on delete cascade,
  role text not null check (role in ('founder', 'executive', 'head')),
  primary key (member_id, role)
);
create unique index altiora_team_roles_one_founder on altiora_team_roles (role) where role = 'founder';
"""

MIGRATIONS = [(2, V2_ACCOUNTS_LISTINGS), (3, V3_STATS), (4, V4_INBOX_CONTACT), (5, V5_ADMIN_AREA), (6, V6_TEAM_PLACES),
              (7, V7_LISTING_HOLDS), (8, V8_DECISION_REASONS), (9, V9_LONGER_NAMES), (10, V10_TEAM_ROLES)]
