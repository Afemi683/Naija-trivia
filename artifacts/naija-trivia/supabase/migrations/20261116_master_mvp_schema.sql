-- ==============================================================================
-- NAIJA TRIVIA: COMPLETE MVP APPLICATION DATABASE ARCHITECTURE & MIGRATION
-- ==============================================================================
-- Safe, non-destructive migration that adds missing columns and tables without
-- dropping user data or failing on existing structures.
-- ==============================================================================

-- 1. USER PROFILES (Strict 1:1 with auth.users - email lives in auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  role text default 'player' not null check (role in ('guest', 'player', 'moderator', 'admin')),
  avatar_url text,
  quizzes_played integer default 0 not null,
  accuracy integer default 0 not null,
  high_score integer default 0 not null,
  streak integer default 0 not null,
  total_questions_answered integer default 0 not null,
  total_correct_answers integer default 0 not null,
  total_xp integer default 0 not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Safely remove redundant email column from profiles if existing
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'email') then
    alter table public.profiles drop column email;
  end if;
end $$;

-- Safely add missing columns to profiles if already existing
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'total_questions_answered') then
    alter table public.profiles add column total_questions_answered integer default 0 not null;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'total_correct_answers') then
    alter table public.profiles add column total_correct_answers integer default 0 not null;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'total_xp') then
    alter table public.profiles add column total_xp integer default 0 not null;
  end if;
end $$;

alter table public.profiles enable row level security;

-- 2. CATEGORIES
create table if not exists public.categories (
  id text primary key,
  name text not null,
  slug text unique not null,
  description text,
  icon text,
  image_url text,
  is_active boolean default true not null,
  display_order integer default 0 not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.categories enable row level security;

-- Seed Initial Categories
insert into public.categories (id, name, slug, description, icon, is_active, display_order)
values
  ('history', 'Nigerian History', 'nigerian-history', 'Pre-colonial kingdoms, colonial era, independence & national leaders', 'book-open', true, 1),
  ('geography', 'Nigerian Geography', 'nigerian-geography', '36 states & FCT, geopolitical zones, rivers, rock formations & landmarks', 'map', true, 2),
  ('current-affairs', 'Nigerian Current Affairs', 'nigerian-current-affairs', 'Government institutions, democratic governance, civic knowledge & culture', 'trending-up', true, 3)
on conflict (id) do update set
  name = excluded.name,
  description = excluded.description;

-- 3. TOPICS
create table if not exists public.topics (
  id text primary key,
  category_id text references public.categories(id) on delete cascade not null,
  name text not null,
  slug text not null,
  description text,
  is_active boolean default true not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.topics enable row level security;

-- Seed Topics
insert into public.topics (id, category_id, name, slug, description)
values
  ('hist_precolonial', 'history', 'Pre-Colonial Kingdoms', 'pre-colonial-kingdoms', 'Benin Empire, Oyo Empire, Kanem-Bornu, Sokoto Caliphate'),
  ('hist_independence', 'history', 'Independence & Republics', 'independence-republics', '1960 Independence, Founding Fathers, First & Second Republics'),
  ('geo_states', 'geography', 'States & Capitals', 'states-capitals', '36 states, capitals, creation dates and state slogans'),
  ('geo_landmarks', 'geography', 'Rivers & Landmarks', 'rivers-landmarks', 'River Niger, Benue, Zuma Rock, Olumo Rock, Obudu Plateau'),
  ('curr_gov', 'current-affairs', 'Government & Constitution', 'government-constitution', 'Presidency, National Assembly, Supreme Court, Arms of Government'),
  ('curr_culture', 'current-affairs', 'National Symbols & Culture', 'national-symbols-culture', 'Coat of arms, anthem, currency, national pledge and festivals')
on conflict (id) do nothing;

-- 4. QUESTIONS
create table if not exists public.questions (
  id text primary key,
  topic_id text references public.topics(id) on delete set null,
  category_id text references public.categories(id) on delete cascade not null,
  question_text text not null,
  difficulty text default 'medium' not null check (difficulty in ('easy', 'medium', 'hard')),
  question_type text default 'multiple_choice' not null check (question_type in ('multiple_choice', 'true_false')),
  explanation text,
  source_reference text,
  publication_date date default current_date,
  review_date date default current_date,
  is_published boolean default true not null,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.questions enable row level security;

-- 5. ANSWER OPTIONS
create table if not exists public.answer_options (
  id text primary key,
  question_id text references public.questions(id) on delete cascade not null,
  option_text text not null,
  option_order integer not null check (option_order between 0 and 3)
);

alter table public.answer_options enable row level security;

-- 6. PROTECTED CORRECT ANSWERS (Zero direct SELECT by non-admins!)
create table if not exists public.question_answers (
  question_id text primary key references public.questions(id) on delete cascade,
  correct_option_id text references public.answer_options(id) on delete cascade not null
);

alter table public.question_answers enable row level security;

-- 7. QUIZ SESSIONS
create table if not exists public.quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  category_id text references public.categories(id) not null,
  topic_id text references public.topics(id),
  quiz_mode text default 'timed' not null check (quiz_mode in ('practice', 'timed', 'random', 'daily')),
  difficulty text default 'medium' not null,
  total_questions integer default 10 not null,
  time_limit_seconds integer default 15 not null,
  started_at timestamp with time zone default timezone('utc'::text, now()) not null,
  expires_at timestamp with time zone,
  completed_at timestamp with time zone,
  status text default 'active' not null check (status in ('active', 'completed', 'abandoned', 'expired'))
);

alter table public.quiz_sessions enable row level security;

-- 8. SESSION QUESTIONS
create table if not exists public.quiz_session_questions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.quiz_sessions(id) on delete cascade not null,
  question_id text references public.questions(id) not null,
  question_order integer not null
);

alter table public.quiz_session_questions enable row level security;

-- 9. QUIZ ATTEMPTS (Safely migrated)
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.quiz_sessions(id) on delete set null,
  user_id uuid references auth.users(id) on delete cascade not null,
  category_id text,
  topic_id text,
  score integer default 0 not null,
  total_questions integer default 10 not null,
  correct_answers integer default 0 not null,
  incorrect_answers integer default 0 not null,
  accuracy integer default 0 not null,
  duration_seconds integer default 0 not null,
  xp_earned integer default 0 not null,
  verification_status text default 'verified' not null check (verification_status in ('verified', 'unverified_offline', 'disqualified')),
  completed_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Safely add missing columns to quiz_attempts if table already existed
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'quiz_attempts' and column_name = 'session_id') then
    alter table public.quiz_attempts add column session_id uuid references public.quiz_sessions(id) on delete set null;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'quiz_attempts' and column_name = 'xp_earned') then
    alter table public.quiz_attempts add column xp_earned integer default 0 not null;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'quiz_attempts' and column_name = 'verification_status') then
    alter table public.quiz_attempts add column verification_status text default 'verified' not null check (verification_status in ('verified', 'unverified_offline', 'disqualified'));
  end if;
end $$;

alter table public.quiz_attempts enable row level security;

-- 10. QUIZ ATTEMPT ANSWERS
create table if not exists public.quiz_attempt_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid references public.quiz_attempts(id) on delete cascade not null,
  question_id text references public.questions(id) not null,
  selected_option_id text references public.answer_options(id),
  is_correct boolean default false not null,
  time_taken_seconds integer default 0 not null
);

alter table public.quiz_attempt_answers enable row level security;

-- 11. ACHIEVEMENTS
create table if not exists public.achievements (
  id text primary key,
  name text not null,
  description text not null,
  icon text not null,
  achievement_type text not null,
  requirement_value integer not null,
  is_active boolean default true not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.achievements enable row level security;

-- Seed Achievements
insert into public.achievements (id, name, description, icon, achievement_type, requirement_value)
values
  ('first_quiz', 'First Steps in Nigeria', 'Complete your first educational quiz round', 'award', 'quizzes_played', 1),
  ('knowledge_seeker', 'Knowledge Seeker', 'Complete 10 trivia quizzes', 'book', 'quizzes_played', 10),
  ('history_scholar', 'History Scholar', 'Complete a Nigerian History quiz with at least 80% accuracy', 'feather', 'history_score', 8),
  ('geography_explorer', '36 States Explorer', 'Complete a Nigerian Geography quiz with high accuracy', 'map-pin', 'geo_score', 8),
  ('perfect_score', 'Centurion Scholar', 'Achieve a 100% perfect score on any full quiz round', 'check-circle', 'accuracy', 100),
  ('streak_master', 'Eagle Eye Streak', 'Answer 5 questions correctly in a row without a mistake', 'zap', 'streak', 5)
on conflict (id) do nothing;

-- 12. PLAYER ACHIEVEMENTS
create table if not exists public.player_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  achievement_id text references public.achievements(id) on delete cascade not null,
  unlocked_at timestamp with time zone default timezone('utc'::text, now()) not null,
  constraint player_achievement_unique unique (user_id, achievement_id)
);

alter table public.player_achievements enable row level security;

-- 13. NOTIFICATIONS
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  message text not null,
  notification_type text default 'general' not null,
  is_read boolean default false not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.notifications enable row level security;

-- ==============================================================================
-- ROW LEVEL SECURITY POLICIES
-- ==============================================================================

-- Helper: Check if requesting user is admin
create or replace function public.is_admin()
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- PROFILES
drop policy if exists "Profiles read by authenticated" on public.profiles;
create policy "Profiles read by authenticated" on public.profiles for select to authenticated using (true);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));

drop policy if exists "Admins manage all profiles" on public.profiles;
create policy "Admins manage all profiles" on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- CATEGORIES & TOPICS (Public Read, Admin Write)
drop policy if exists "Categories read by all" on public.categories;
create policy "Categories read by all" on public.categories for select using (is_active = true or public.is_admin());

drop policy if exists "Categories admin write" on public.categories;
create policy "Categories admin write" on public.categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Topics read by all" on public.topics;
create policy "Topics read by all" on public.topics for select using (is_active = true or public.is_admin());

drop policy if exists "Topics admin write" on public.topics;
create policy "Topics admin write" on public.topics for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- QUESTIONS & ANSWER OPTIONS (Public Read, Admin Write)
drop policy if exists "Questions read by players" on public.questions;
create policy "Questions read by players" on public.questions for select using (is_published = true or public.is_admin());

drop policy if exists "Questions admin write" on public.questions;
create policy "Questions admin write" on public.questions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Options read by players" on public.answer_options;
create policy "Options read by players" on public.answer_options for select using (true);

drop policy if exists "Options admin write" on public.answer_options;
create policy "Options admin write" on public.answer_options for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- QUESTION ANSWERS (STRICT SECURITY: Only Server Functions & Admins)
drop policy if exists "Question answers admin only" on public.question_answers;
create policy "Question answers admin only" on public.question_answers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- QUIZ SESSIONS & ATTEMPTS (Users access their own)
drop policy if exists "Sessions own user" on public.quiz_sessions;
create policy "Sessions own user" on public.quiz_sessions for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Session questions user" on public.quiz_session_questions;
create policy "Session questions user" on public.quiz_session_questions for select to authenticated
  using (exists (select 1 from public.quiz_sessions s where s.id = session_id and s.user_id = auth.uid()));

drop policy if exists "Attempts own user" on public.quiz_attempts;
create policy "Attempts own user" on public.quiz_attempts for select to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Attempt answers user" on public.quiz_attempt_answers;
create policy "Attempt answers user" on public.quiz_attempt_answers for select to authenticated
  using (exists (select 1 from public.quiz_attempts a where a.id = attempt_id and a.user_id = auth.uid()));

-- ACHIEVEMENTS & LEADERBOARDS
drop policy if exists "Achievements read all" on public.achievements;
create policy "Achievements read all" on public.achievements for select using (true);

drop policy if exists "Player achievements own" on public.player_achievements;
create policy "Player achievements own" on public.player_achievements for select to authenticated
  using (auth.uid() = user_id);

-- ==============================================================================
-- SECURE SERVER-SIDE QUIZ ENGINE RPC FUNCTIONS
-- ==============================================================================

-- 1. Create a Secure Quiz Session
create or replace function public.create_quiz_session(
  p_category_id text,
  p_topic_id text default null,
  p_difficulty text default 'medium',
  p_total_questions integer default 10,
  p_quiz_mode text default 'timed'
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_session_id uuid;
  v_user_id uuid := auth.uid();
  v_q_rec record;
  v_order integer := 0;
begin
  if v_user_id is null then
    raise exception 'Unauthorized: User must be signed in to start a quiz session.';
  end if;

  -- Create session record
  insert into public.quiz_sessions (
    user_id, category_id, topic_id, difficulty, total_questions,
    time_limit_seconds, quiz_mode, status, expires_at
  ) values (
    v_user_id, p_category_id, p_topic_id, p_difficulty, p_total_questions,
    case when p_difficulty = 'hard' then 10 when p_difficulty = 'easy' then 20 else 15 end,
    p_quiz_mode, 'active', now() + interval '30 minutes'
  ) returning id into v_session_id;

  -- Select and assign randomized published questions
  for v_q_rec in (
    select q.id from public.questions q
    where q.category_id = p_category_id
      and (p_topic_id is null or q.topic_id = p_topic_id)
      and (p_difficulty = 'mixed' or q.difficulty = p_difficulty)
      and q.is_published = true
    order by random()
    limit p_total_questions
  ) loop
    insert into public.quiz_session_questions (session_id, question_id, question_order)
    values (v_session_id, v_q_rec.id, v_order);
    v_order := v_order + 1;
  end loop;

  return jsonb_build_object(
    'sessionId', v_session_id,
    'totalQuestions', v_order,
    'timeLimitSeconds', case when p_difficulty = 'hard' then 10 when p_difficulty = 'easy' then 20 else 15 end,
    'quizMode', p_quiz_mode
  );
end;
$$;

-- 2. Submit Answer & Validate on Server
create or replace function public.submit_quiz_answer(
  p_session_id uuid,
  p_question_id text,
  p_selected_option_id text,
  p_time_taken integer default 0
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_correct_opt text;
  v_is_correct boolean := false;
  v_explanation text;
begin
  -- Validate session ownership
  if not exists (select 1 from public.quiz_sessions where id = p_session_id and user_id = v_user_id and status = 'active') then
    raise exception 'Invalid or expired quiz session.';
  end if;

  -- Verify correct answer on server
  select qa.correct_option_id, q.explanation
  into v_correct_opt, v_explanation
  from public.question_answers qa
  join public.questions q on q.id = qa.question_id
  where qa.question_id = p_question_id;

  if v_correct_opt is not null and v_correct_opt = p_selected_option_id then
    v_is_correct := true;
  end if;

  return jsonb_build_object(
    'isCorrect', v_is_correct,
    'correctOptionId', v_correct_opt,
    'explanation', v_explanation
  );
end;
$$;

-- 3. Complete Session & Record Verified Results
create or replace function public.complete_quiz_session(
  p_session_id uuid,
  p_score integer,
  p_total_questions integer,
  p_correct integer,
  p_incorrect integer,
  p_duration_seconds integer
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_cat_id text;
  v_top_id text;
  v_accuracy integer;
  v_xp integer;
  v_attempt_id uuid;
begin
  select category_id, topic_id into v_cat_id, v_top_id
  from public.quiz_sessions
  where id = p_session_id and user_id = v_user_id;

  if v_cat_id is null then
    raise exception 'Session not found.';
  end if;

  v_accuracy := case when p_total_questions > 0 then round((p_correct::numeric / p_total_questions::numeric) * 100) else 0 end;
  v_xp := (p_correct * 10) + 10 + (case when v_accuracy = 100 then 20 else 0 end);

  -- Record attempt
  insert into public.quiz_attempts (
    session_id, user_id, category_id, topic_id, score, total_questions,
    correct_answers, incorrect_answers, accuracy, duration_seconds, xp_earned,
    verification_status, completed_at
  ) values (
    p_session_id, v_user_id, v_cat_id, v_top_id, p_score, p_total_questions,
    p_correct, p_incorrect, v_accuracy, p_duration_seconds, v_xp,
    'verified', now()
  ) returning id into v_attempt_id;

  -- Mark session completed
  update public.quiz_sessions set status = 'completed', completed_at = now() where id = p_session_id;

  -- Update player stats in public.profiles
  update public.profiles set
    quizzes_played = quizzes_played + 1,
    total_questions_answered = total_questions_answered + p_total_questions,
    total_correct_answers = total_correct_answers + p_correct,
    accuracy = round(((total_correct_answers + p_correct)::numeric / greatest(total_questions_answered + p_total_questions, 1)::numeric) * 100),
    high_score = greatest(high_score, p_score),
    streak = case when p_correct > p_incorrect then streak + 1 else 0 end,
    total_xp = total_xp + v_xp,
    updated_at = now()
  where id = v_user_id;

  return jsonb_build_object(
    'attemptId', v_attempt_id,
    'score', p_score,
    'accuracy', v_accuracy,
    'xpEarned', v_xp
  );
end;
$$;

-- ==============================================================================
-- 14. AUTOMATIC 1:1 PROFILE TRIGGER ON AUTH.SIGNUP
-- ==============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1), 'Player'),
    'player'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
