-- Secure Examination Management System — Supabase schema + RLS
-- Apply with: supabase db push  (or paste into the SQL editor)
-- The app runs in MOCK_MODE by default; this schema is the production swap-in.

create extension if not exists pgcrypto;

-- ---------- helpers ----------
create or replace function public.app_role()
returns text language sql stable as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'CANDIDATE');
$$;

create or replace function public.is_admin() returns boolean language sql stable as $$
  select public.app_role() = 'ADMIN';
$$;

create or replace function public.is_examiner() returns boolean language sql stable as $$
  select public.app_role() in ('EXAMINER', 'ADMIN');
$$;

-- ---------- users ----------
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null unique,
  role text not null check (role in ('ADMIN','EXAMINER','CANDIDATE')) default 'CANDIDATE',
  active boolean not null default true,
  prefs jsonb not null default '{"fontSize":"md","theme":"light","highContrast":false,"palettePosition":"left","splitLayout":true}'::jsonb,
  mfa_enabled boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.users enable row level security;
create policy "users read self or staff" on public.users for select to authenticated
  using (id = auth.uid() or public.is_examiner());
create policy "users update self prefs" on public.users for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "admin manages users" on public.users for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- question bank ----------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id),
  category_id uuid not null references public.categories(id),
  type text not null check (type in ('SINGLE','MULTI','WRITTEN')),
  difficulty smallint not null check (difficulty between 1 and 3),
  text text not null,
  marks numeric not null default 2,
  negative_marking numeric not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  text text not null,
  "order" int not null default 0
);
-- Correct answers live in a table with NO client-readable policy.
create table if not exists public.question_keys (
  question_id uuid primary key references public.questions(id) on delete cascade,
  correct_option_ids uuid[] not null default '{}',
  explanation text not null default ''
);

alter table public.categories enable row level security;
alter table public.questions enable row level security;
alter table public.options enable row level security;
alter table public.question_keys enable row level security;

create policy "categories readable" on public.categories for select to authenticated using (true);
create policy "categories staff write" on public.categories for all to authenticated
  using (public.is_examiner()) with check (public.is_examiner());
create policy "questions staff manage" on public.questions for all to authenticated
  using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());
create policy "options readable like questions" on public.options for select to authenticated
  using (exists (select 1 from public.questions q where q.id = options.question_id));
create policy "options staff manage" on public.options for all to authenticated
  using (public.is_examiner()) with check (public.is_examiner());
-- Intentionally no policy on question_keys: only the service-role key can read it.

-- ---------- exams ----------
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id),
  title text not null,
  instructions text not null default '',
  start_at timestamptz not null,
  end_at timestamptz not null,
  duration_min int not null,
  total_marks numeric not null default 0,
  shuffle_questions boolean not null default true,
  shuffle_options boolean not null default true,
  blueprint jsonb not null default '{}'::jsonb,
  results_published boolean not null default false,
  is_published boolean not null default false,
  grace_sec int not null default 30,
  seed_commitment text not null,
  seed_reveal text,
  pass_percent numeric not null default 40,
  created_at timestamptz not null default now()
);

-- Defined after public.exams so PostgreSQL can validate the SQL body.
create or replace function public.owns_exam(p_exam uuid)
returns boolean language sql stable as $$
  select exists (
    select 1 from public.exams e
    where e.id = p_exam and (e.owner_id = auth.uid() or public.is_admin())
  );
$$;

create table if not exists public.exam_questions (
  exam_id uuid not null references public.exams(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  marks numeric not null default 2,
  "order" int not null default 0,
  primary key (exam_id, question_id)
);
create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  candidate_id uuid not null references public.users(id),
  status text not null default 'ENROLLED',
  created_at timestamptz not null default now(),
  unique (exam_id, candidate_id)
);
alter table public.exams enable row level security;
alter table public.exam_questions enable row level security;
alter table public.enrollments enable row level security;
create policy "exams published or owned" on public.exams for select to authenticated
  using (is_published or owner_id = auth.uid() or public.is_admin());
create policy "exams staff manage" on public.exams for all to authenticated
  using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());
create policy "exam questions readable" on public.exam_questions for select to authenticated
  using (exists (select 1 from public.exams e where e.id = exam_id and (e.is_published or e.owner_id = auth.uid())));
create policy "exam questions staff manage" on public.exam_questions for all to authenticated
  using (public.owns_exam(exam_id)) with check (public.owns_exam(exam_id));
create policy "enrollments own or staff" on public.enrollments for select to authenticated
  using (candidate_id = auth.uid() or public.owns_exam(exam_id));
create policy "enrollments staff manage" on public.enrollments for all to authenticated
  using (public.owns_exam(exam_id)) with check (public.owns_exam(exam_id));

-- Defined after exam_questions and enrollments exist.
create policy "questions readable for enrolled exams" on public.questions for select to authenticated
  using (
    public.is_examiner() or exists (
      select 1 from public.exam_questions eq
      join public.enrollments en on en.exam_id = eq.exam_id and en.candidate_id = auth.uid()
      where eq.question_id = questions.id
    )
  );

-- ---------- attempts and private paper ----------
create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  candidate_id uuid not null references public.users(id),
  is_sandbox boolean not null default false,
  started_at timestamptz not null default now(),
  deadline_at timestamptz not null,
  submitted_at timestamptz,
  status text not null default 'IN_PROGRESS',
  score numeric not null default 0,
  balance_score numeric not null default 0,
  verify_code text not null unique,
  seed text not null,
  last_hash text not null,
  chain_seq int not null default 0,
  acknowledged_policy boolean not null default false,
  fullscreen_exits int not null default 0,
  tab_blurs int not null default 0,
  paste_count int not null default 0,
  resumed_count int not null default 0,
  unique (exam_id, candidate_id, is_sandbox)
);
-- Snapshot contains the answer key; never expose to clients via RLS.
create table if not exists public.attempt_papers (
  attempt_id uuid primary key references public.attempts(id) on delete cascade,
  paper_snapshot jsonb not null
);
create table if not exists public.answers (
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  question_id uuid not null,
  selected uuid[] not null default '{}',
  text text not null default '',
  marked boolean not null default false,
  saved_at timestamptz not null default now(),
  client_seq int not null,
  seq int not null,
  awarded numeric not null default 0,
  feedback text not null default '',
  prev_hash text not null,
  hash text not null,
  primary key (attempt_id, question_id)
);
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  type text not null,
  meta jsonb not null default '{}'::jsonb,
  at timestamptz not null default now(),
  seq int not null,
  prev_hash text not null,
  hash text not null
);
create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  question_id uuid not null,
  answer_hash text not null,
  client_seq int not null,
  server_time timestamptz not null default now(),
  sig text not null
);
create table if not exists public.scratchpads (
  attempt_id uuid primary key references public.attempts(id) on delete cascade,
  content text not null default '',
  strokes jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.lock_events (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  type text not null,
  actor_id uuid,
  at timestamptz not null default now(),
  seq int not null,
  prev_hash text not null,
  hash text not null
);
create table if not exists public.unlock_codes (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  issued_by uuid not null references public.users(id),
  code_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz
);

alter table public.attempts enable row level security;
alter table public.attempt_papers enable row level security;
alter table public.answers enable row level security;
alter table public.events enable row level security;
alter table public.receipts enable row level security;
alter table public.scratchpads enable row level security;
alter table public.lock_events enable row level security;
alter table public.unlock_codes enable row level security;

create policy "attempts own or staff" on public.attempts for select to authenticated
  using (candidate_id = auth.uid() or public.owns_exam(exam_id));
create policy "attempts candidate insert" on public.attempts for insert to authenticated
  with check (candidate_id = auth.uid());
create policy "attempts candidate update" on public.attempts for update to authenticated
  using (candidate_id = auth.uid()) with check (candidate_id = auth.uid());
-- No policy on attempt_papers: only the service-role key reads the snapshot.
create policy "answers own or staff" on public.answers for select to authenticated
  using (exists (select 1 from public.attempts a where a.id = attempt_id and (a.candidate_id = auth.uid() or public.owns_exam(a.exam_id))));
create policy "answers candidate write" on public.answers for all to authenticated
  using (exists (select 1 from public.attempts a where a.id = attempt_id and a.candidate_id = auth.uid()))
  with check (exists (select 1 from public.attempts a where a.id = attempt_id and a.candidate_id = auth.uid() and a.status = 'IN_PROGRESS'));
create policy "events own or staff" on public.events for select to authenticated
  using (exists (select 1 from public.attempts a where a.id = attempt_id and (a.candidate_id = auth.uid() or public.owns_exam(a.exam_id))));
create policy "events candidate insert" on public.events for insert to authenticated
  with check (exists (select 1 from public.attempts a where a.id = attempt_id and a.candidate_id = auth.uid()));
create policy "receipts own" on public.receipts for select to authenticated
  using (exists (select 1 from public.attempts a where a.id = attempt_id and a.candidate_id = auth.uid()));
create policy "scratch own" on public.scratchpads for all to authenticated
  using (exists (select 1 from public.attempts a where a.id = attempt_id and a.candidate_id = auth.uid()))
  with check (exists (select 1 from public.attempts a where a.id = attempt_id and a.candidate_id = auth.uid()));
create policy "lock events own or staff" on public.lock_events for select to authenticated
  using (exists (select 1 from public.attempts a where a.id = attempt_id and (a.candidate_id = auth.uid() or public.owns_exam(a.exam_id))));
create policy "unlock codes staff" on public.unlock_codes for all to authenticated
  using (public.is_examiner()) with check (public.is_examiner());

-- ---------- collaboration, disputes, audit ----------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  message text not null,
  at timestamptz not null default now(),
  author_id uuid not null references public.users(id)
);
create table if not exists public.disputes (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  candidate_id uuid not null references public.users(id),
  question_id uuid,
  type text not null check (type in ('GRADING','AMBIGUOUS','TECHNICAL')),
  reason text not null,
  status text not null default 'OPEN',
  resolution text not null default '',
  resolver_id uuid,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  score_before numeric,
  score_after numeric
);
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.users(id),
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);
alter table public.announcements enable row level security;
alter table public.disputes enable row level security;
alter table public.audit_log enable row level security;
create policy "announcements visible" on public.announcements for select to authenticated
  using (public.owns_exam(exam_id) or exists (select 1 from public.enrollments e where e.exam_id = announcements.exam_id and e.candidate_id = auth.uid()));
create policy "announcements staff write" on public.announcements for all to authenticated
  using (public.owns_exam(exam_id)) with check (public.owns_exam(exam_id));
create policy "disputes own or staff" on public.disputes for select to authenticated
  using (candidate_id = auth.uid() or public.owns_exam(exam_id));
create policy "disputes candidate insert" on public.disputes for insert to authenticated
  with check (candidate_id = auth.uid());
create policy "disputes staff update" on public.disputes for update to authenticated
  using (public.owns_exam(exam_id)) with check (public.owns_exam(exam_id));
create policy "audit admin only" on public.audit_log for select to authenticated using (public.is_admin());

-- ---------- server state document (Supabase adapter) ----------
-- The app's trusted route handlers keep one JSONB document so every mutation
-- has the same atomic semantics as the mock file store. RLS is enabled with
-- NO policies, so only the service-role key (server env only) can access it.
create table if not exists public.app_state (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_state enable row level security;

-- Advisory lock makes writes safe across multiple serverless instances.
create or replace function public.exam_save_state(p_data jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(8675309);
  insert into public.app_state (id, data) values ('main', p_data)
  on conflict (id) do update set data = excluded.data, updated_at = now();
end;
$$;
revoke all on function public.exam_save_state(jsonb) from public, anon, authenticated;
grant execute on function public.exam_save_state(jsonb) to service_role;

-- Verify endpoint reads with the service-role key, bypassing RLS.
-- Keep answer keys and paper snapshots out of every client-readable policy.

-- Realtime (optional): alter publication supabase_realtime add table public.announcements;
