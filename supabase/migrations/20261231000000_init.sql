-- CareConnect schema. Every table is private to its owner through row level security.

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  name text not null default '' check (length(name) <= 200),
  email text not null default '' check (length(email) <= 320)
);

create table public.conversations (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  title text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.messages (
  user_id uuid not null default auth.uid(),
  id text not null,
  conversation_id text not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (length(content) <= 20000),
  is_emergency boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, conversation_id) references public.conversations(user_id, id) on delete cascade
);
create index messages_conversation on public.messages (user_id, conversation_id, created_at);

create table public.appointments (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  purpose text not null check (length(purpose) between 1 and 500),
  specialty text not null,
  provider text not null,
  date date not null,
  time text not null check (time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  notes text not null default '' check (length(notes) <= 2000),
  status text not null check (status in ('upcoming', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);
-- One booking per provider and time, across all users.
create unique index appointments_one_per_slot on public.appointments (provider, date, time) where status = 'upcoming';

create table public.checklists (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  main_concern text not null default '',
  symptom_onset text not null default '',
  changes_over_time text not null default '',
  current_medications text not null default '',
  known_allergies text not null default '',
  questions_for_clinician text not null default '',
  updated_at timestamptz not null default now()
);

create table public.saved_articles (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  article_id text not null,
  primary key (user_id, article_id)
);

-- Who changed which appointment. Holds no health text.
create table public.audit_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  appointment_id text not null,
  at timestamptz not null default now()
);

create table public.ai_requests (
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
create index ai_requests_recent on public.ai_requests (user_id, at);

do $$
declare t text;
begin
  foreach t in array array['profiles','conversations','messages','appointments','checklists','saved_articles','audit_log','ai_requests'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
  foreach t in array array['profiles','conversations','messages','appointments','checklists','saved_articles'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy own_rows on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

grant select on public.audit_log to authenticated;
create policy read_own_audit on public.audit_log for select to authenticated using (user_id = auth.uid());

create function public.log_appointment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Skipped while the whole account is being removed.
  if exists (select 1 from auth.users where id = coalesce(new.user_id, old.user_id)) then
    insert into public.audit_log (user_id, action, appointment_id)
    values (coalesce(new.user_id, old.user_id), lower(tg_op), coalesce(new.id, old.id));
  end if;
  return null;
end $$;
create trigger appointments_audit after insert or update or delete on public.appointments
  for each row execute function public.log_appointment();

-- Records one AI request and says whether the user is within 20 per 10 minutes.
create function public.consume_ai_quota() returns boolean
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return false; end if;
  perform pg_advisory_xact_lock(hashtext(uid::text));
  delete from public.ai_requests where user_id = uid and at < now() - interval '1 day';
  if (select count(*) from public.ai_requests where user_id = uid and at > now() - interval '10 minutes') >= 20 then
    return false;
  end if;
  insert into public.ai_requests (user_id) values (uid);
  return true;
end $$;

-- Deleting the auth user cascades to every table above.
create function public.delete_my_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;

revoke all on function public.consume_ai_quota(), public.delete_my_account(), public.log_appointment() from public, anon;
grant execute on function public.consume_ai_quota(), public.delete_my_account() to authenticated;
