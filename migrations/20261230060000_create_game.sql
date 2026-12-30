-- Who Asked? game tables and rules.
--
-- The tables live in the "private" schema, which the data API does not serve.
-- Browsers can only call the functions in "public" at the end of this file.
-- Each function decides what the caller may see, so the correct answer and the
-- author of a question never leave the database before the reveal.

create schema private;

create table private.rooms (
  id         bigint generated always as identity primary key,
  code       text not null unique,
  phase      text not null default 'lobby'
             check (phase in ('lobby', 'answer', 'guess', 'reveal', 'final')),
  turn       smallint not null default 0,   -- question being played, from 1
  turns      smallint not null default 0,   -- questions in this game
  deadline   timestamptz,                   -- when the phase ends by itself
  created_at timestamptz not null default now()
);

create table private.players (
  id        bigint generated always as identity primary key,
  room_id   bigint not null references private.rooms (id) on delete cascade,
  name      text not null check (char_length(name) between 1 and 16),
  token     uuid not null unique default gen_random_uuid(),  -- the player's secret
  is_host   boolean not null default false,
  points    integer not null default 0
);
create unique index players_room_name_idx on private.players (room_id, lower(name));

create table private.questions (
  id        bigint generated always as identity primary key,
  room_id   bigint not null references private.rooms (id) on delete cascade,
  author_id bigint not null references private.players (id) on delete cascade,
  slot      smallint not null check (slot in (1, 2)),  -- two questions each
  prompt    text not null check (char_length(prompt) between 3 and 140),
  options   text[] not null check (cardinality(options) between 2 and 4),
  correct   smallint not null check (correct between 1 and cardinality(options)),
  turn      smallint,                                  -- set when the game starts
  unique (author_id, slot),
  unique (room_id, turn)
);

create table private.picks (
  question_id bigint not null references private.questions (id) on delete cascade,
  player_id   bigint not null references private.players (id) on delete cascade,
  answer      smallint,
  guess_id    bigint references private.players (id) on delete cascade,
  primary key (question_id, player_id)
);
create index picks_player_idx on private.picks (player_id);
create index picks_guess_idx on private.picks (guess_id);

alter table private.rooms     enable row level security;
alter table private.players   enable row level security;
alter table private.questions enable row level security;
alter table private.picks     enable row level security;

-- Helpers ---------------------------------------------------------------------

-- Collapse spaces, and drop control and text-direction characters.
create function private.clean(p_text text) returns text
  language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(
    regexp_replace(coalesce(p_text, ''), E'[\u202A-\u202E\u2066-\u2069]', '', 'g'),
    '[[:space:][:cntrl:]]+', ' ', 'g'))
$$;

create function private.phase_length(p_phase text) returns interval
  language sql immutable set search_path = '' as $$
  select case p_phase
    when 'answer' then interval '25 seconds'
    when 'guess'  then interval '20 seconds'
    when 'reveal' then interval '12 seconds'
  end
$$;

create function private.player_for(p_token uuid) returns private.players
  language plpgsql stable set search_path = '' as $$
declare v_me private.players;
begin
  select * into v_me from private.players where token = p_token;
  if not found then
    raise exception 'You are not in this room any more.';
  end if;
  return v_me;
end $$;

-- Move a room to its next phase. The caller must hold the lock on the room row.
create function private.advance(p_room private.rooms) returns void
  language plpgsql set search_path = '' as $$
declare v_next text;
begin
  if p_room.phase = 'answer' then
    v_next := 'guess';
  elsif p_room.phase = 'guess' then
    v_next := 'reveal';
    -- 1 point for the right answer and 1 for the right guess. Authors know both
    -- for their own question, so they score nothing on it.
    update private.players p
       set points = p.points
                  + (k.answer is not distinct from q.correct)::int
                  + (k.guess_id is not distinct from q.author_id)::int
      from private.questions q
      join private.picks k on k.question_id = q.id
     where q.room_id = p_room.id and q.turn = p_room.turn
       and k.player_id = p.id and p.id <> q.author_id;
  elsif p_room.phase = 'reveal' and p_room.turn < p_room.turns then
    v_next := 'answer';
  elsif p_room.phase = 'reveal' then
    v_next := 'final';
  else
    return;
  end if;

  update private.rooms
     set phase = v_next,
         turn = turn + (v_next = 'answer')::int,
         deadline = clock_timestamp() + private.phase_length(v_next)
   where id = p_room.id;
end $$;

-- Advance a room whose time is up. Every poll calls this, so the game keeps moving
-- without a scheduler, even when the host's phone is off. When several polls
-- arrive together, the row lock lets only one of them advance the room.
create function private.tick(p_room_id bigint) returns void
  language plpgsql set search_path = '' as $$
declare v_room private.rooms;
begin
  select * into v_room from private.rooms
   where id = p_room_id and deadline <= clock_timestamp()
   for update;
  if found then
    perform private.advance(v_room);
  end if;
end $$;

-- Functions that the browser calls ----------------------------------------------

create function public.ping() returns boolean
  language sql stable set search_path = '' as $$ select true $$;

create function public.create_room(p_name text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare
  c_letters constant text := 'BCDFGHJKLMNPQRSTVWXZ';  -- no vowels, so no rude words
  v_code text;
  v_room_id bigint;
  v_token uuid;
begin
  -- Old rooms go first. Nothing a player typed is kept for more than a day.
  delete from private.rooms
   where created_at < now() - interval '1 day'
      or (phase = 'lobby' and created_at < now() - interval '3 hours');
  if (select count(*) from private.rooms) >= 2000 then
    raise exception 'Too many rooms are open right now. Try again later.';
  end if;

  loop
    select string_agg(substr(c_letters, 1 + floor(random() * 20)::int, 1), '')
      into v_code from generate_series(1, 4);
    insert into private.rooms (code) values (v_code)
      on conflict (code) do nothing returning id into v_room_id;
    exit when v_room_id is not null;
  end loop;

  if char_length(private.clean(p_name)) not between 1 and 16 then
    raise exception 'Enter a name of 1 to 16 characters.';
  end if;
  insert into private.players (room_id, name, is_host)
    values (v_room_id, private.clean(p_name), true) returning token into v_token;
  return jsonb_build_object('code', v_code, 'token', v_token);
end $$;

create function public.join_room(p_code text, p_name text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare
  v_room private.rooms;
  v_token uuid;
begin
  select * into v_room from private.rooms where code = upper(btrim(p_code)) for update;
  if not found then
    raise exception 'No room has that code. Check it and try again.';
  elsif v_room.phase <> 'lobby' then
    raise exception 'That game has already started.';
  elsif (select count(*) from private.players where room_id = v_room.id) >= 30 then
    raise exception 'That room is full.';
  elsif char_length(private.clean(p_name)) not between 1 and 16 then
    raise exception 'Enter a name of 1 to 16 characters.';
  end if;

  insert into private.players (room_id, name) values (v_room.id, private.clean(p_name))
    on conflict do nothing returning token into v_token;
  if v_token is null then
    raise exception 'Someone in that room already has that name.';
  end if;
  return jsonb_build_object('code', v_room.code, 'token', v_token);
end $$;

create function public.save_question(
  p_token uuid, p_slot int, p_prompt text, p_options text[], p_correct int
) returns void
  language plpgsql security definer set search_path = '' as $$
declare
  v_me private.players := private.player_for(p_token);
  v_prompt text := private.clean(p_prompt);
  v_options text[];
begin
  perform 1 from private.rooms where id = v_me.room_id and phase = 'lobby' for update;
  if not found then
    raise exception 'The game has started, so questions are locked.';
  end if;

  select array_agg(private.clean(o) order by n) into v_options
    from unnest(p_options) with ordinality as t (o, n);
  if p_slot is null or p_slot not in (1, 2) then
    raise exception 'Everyone writes two questions.';
  elsif char_length(v_prompt) not between 3 and 140 then
    raise exception 'Write a question of 3 to 140 characters.';
  elsif coalesce(cardinality(v_options), 0) not between 2 and 4 then
    raise exception 'Give 2 to 4 options.';
  elsif exists (select 1 from unnest(v_options) o where char_length(o) not between 1 and 60) then
    raise exception 'Each option needs 1 to 60 characters.';
  elsif (select count(distinct lower(o)) from unnest(v_options) o) < cardinality(v_options) then
    raise exception 'Two of your options are the same.';
  elsif p_correct is null or p_correct not between 1 and cardinality(v_options) then
    raise exception 'Mark which option is right.';
  end if;

  insert into private.questions (room_id, author_id, slot, prompt, options, correct)
    values (v_me.room_id, v_me.id, p_slot, v_prompt, v_options, p_correct)
  on conflict (author_id, slot) do update
    set prompt = excluded.prompt, options = excluded.options, correct = excluded.correct;
end $$;

-- The host removes someone, or a player leaves. Only in the lobby.
create function public.remove_player(p_token uuid, p_player_id bigint) returns void
  language plpgsql security definer set search_path = '' as $$
declare v_me private.players := private.player_for(p_token);
begin
  perform 1 from private.rooms where id = v_me.room_id and phase = 'lobby' for update;
  if not found then
    raise exception 'Nobody can leave once the game has started.';
  elsif p_player_id is distinct from v_me.id and not v_me.is_host then
    raise exception 'Only the host can remove players.';
  end if;

  delete from private.players where id = p_player_id and room_id = v_me.room_id;
  if p_player_id = v_me.id and v_me.is_host then
    update private.players set is_host = true
     where id = (select min(id) from private.players where room_id = v_me.room_id);
    if not found then
      delete from private.rooms where id = v_me.room_id;
    end if;
  end if;
end $$;

-- p_turns limits the game to that many questions. Null plays all of them.
create function public.start_game(p_token uuid, p_turns int default null) returns void
  language plpgsql security definer set search_path = '' as $$
declare
  v_me private.players := private.player_for(p_token);
  v_turns int;
begin
  if not v_me.is_host then
    raise exception 'Only the host can start the game.';
  end if;
  perform 1 from private.rooms where id = v_me.room_id and phase = 'lobby' for update;
  if not found then
    return;  -- a double tap: the game is already running
  elsif (select count(*) from private.players where room_id = v_me.room_id) < 3 then
    raise exception 'You need at least 3 players.';
  elsif (select count(*) from private.questions where room_id = v_me.room_id) < 3 then
    raise exception 'You need at least 3 questions.';
  end if;

  -- With a limit, take one question from everyone before a second from anyone.
  with ranked as (
    select id, options, correct, row_number() over (partition by author_id order by random()) as nth
      from private.questions where room_id = v_me.room_id
  ), chosen as (
    -- greatest() skips nulls, so a missing limit has to stay outside it
    select * from ranked order by nth, random()
     limit case when p_turns is not null then greatest(p_turns, 3) end
  ), shuffled as (
    -- Options are shuffled too, because most people type the right one first.
    select c.id, row_number() over (order by random()) as turn, o.options,
           array_position(o.old_places, c.correct::bigint) as correct
      from chosen c
      cross join lateral (
        select array_agg(option order by r) as options, array_agg(place order by r) as old_places
          from (select option, place, random() as r
                  from unnest(c.options) with ordinality as u (option, place)) as mixed
      ) o
  )
  update private.questions q
     set turn = s.turn, options = s.options, correct = s.correct
    from shuffled s where s.id = q.id;
  get diagnostics v_turns = row_count;

  update private.rooms
     set phase = 'answer', turn = 1, turns = v_turns,
         deadline = clock_timestamp() + private.phase_length('answer')
   where id = v_me.room_id;
end $$;

-- Record an answer or a guess. The first tap counts, and later ones change nothing.
create function public.submit_pick(
  p_token uuid, p_turn int, p_answer int default null, p_guess bigint default null
) returns void
  language plpgsql security definer set search_path = '' as $$
declare
  v_me private.players := private.player_for(p_token);
  v_room private.rooms;
  v_question private.questions;
  v_done int;
begin
  select * into v_room from private.rooms where id = v_me.room_id for update;
  if v_room.turn is distinct from p_turn
     or v_room.phase is distinct from (case when p_guess is null then 'answer' else 'guess' end)
     or v_room.deadline <= clock_timestamp() then
    raise exception 'Too late, time is up.';
  end if;
  select * into v_question from private.questions
   where room_id = v_room.id and turn = v_room.turn;

  if v_room.phase = 'answer' then
    if p_answer is null or p_answer not between 1 and cardinality(v_question.options) then
      raise exception 'Pick one of the options.';
    end if;
    insert into private.picks (question_id, player_id, answer)
      values (v_question.id, v_me.id, p_answer) on conflict do nothing;
  else
    if p_guess = v_me.id or not exists (
      select 1 from private.players where id = p_guess and room_id = v_room.id
    ) then
      raise exception 'Pick another player.';
    end if;
    insert into private.picks as k (question_id, player_id, guess_id)
      values (v_question.id, v_me.id, p_guess)
      on conflict (question_id, player_id) do update
        set guess_id = excluded.guess_id where k.guess_id is null;
  end if;

  -- Move on early once everyone has tapped.
  select count(case when v_room.phase = 'answer' then answer else guess_id end) into v_done
    from private.picks where question_id = v_question.id;
  if v_done >= (select count(*) from private.players where room_id = v_room.id) then
    perform private.advance(v_room);
  end if;
end $$;

-- The host skips the rest of the reveal.
create function public.next_question(p_token uuid, p_turn int) returns void
  language plpgsql security definer set search_path = '' as $$
declare
  v_me private.players := private.player_for(p_token);
  v_room private.rooms;
begin
  if not v_me.is_host then
    raise exception 'Only the host can move the game on.';
  end if;
  select * into v_room from private.rooms where id = v_me.room_id for update;
  if v_room.phase = 'reveal' and v_room.turn = p_turn then
    perform private.advance(v_room);
  end if;
end $$;

-- Back to the lobby with the same players, no points and new questions to write.
create function public.play_again(p_token uuid) returns void
  language plpgsql security definer set search_path = '' as $$
declare v_me private.players := private.player_for(p_token);
begin
  if not v_me.is_host then
    raise exception 'Only the host can start another game.';
  end if;
  update private.rooms
     set phase = 'lobby', turn = 0, turns = 0, deadline = null, created_at = now()
   where id = v_me.room_id and phase = 'final';
  if found then
    delete from private.questions where room_id = v_me.room_id;
    update private.players set points = 0 where room_id = v_me.room_id;
  end if;
end $$;

-- Everything a screen needs. Without a token it returns the big-screen view.
-- Returns null when the room does not exist.
create function public.room_state(p_code text, p_token uuid default null) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare
  v_room private.rooms;
  v_me private.players;
  v_question private.questions;
  v_pick private.picks;
  v_state jsonb;
begin
  select * into v_room from private.rooms where code = upper(btrim(p_code));
  if not found then
    return null;
  end if;
  perform private.tick(v_room.id);
  select * into v_room from private.rooms where id = v_room.id;
  select * into v_me from private.players where token = p_token and room_id = v_room.id;

  v_state := jsonb_build_object(
    'code', v_room.code,
    'phase', v_room.phase,
    'turn', v_room.turn,
    'turns', v_room.turns,
    'msLeft', greatest(0, round(extract(epoch from v_room.deadline - clock_timestamp()) * 1000)),
    'me', case when v_me.id is not null then
            jsonb_build_object('id', v_me.id, 'name', v_me.name, 'host', v_me.is_host) end,
    'players', (
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'name', p.name, 'host', p.is_host, 'points', p.points,
               'written', (select count(*) from private.questions q where q.author_id = p.id)
             ) order by p.id)
        from private.players p where p.room_id = v_room.id)
  );

  if v_room.phase = 'lobby' then
    return v_state || jsonb_build_object('myQuestions', coalesce((
      select jsonb_agg(jsonb_build_object('slot', slot, 'prompt', prompt,
                                          'options', to_jsonb(options), 'correct', correct) order by slot)
        from private.questions where author_id = v_me.id), '[]'));
  end if;

  if v_room.phase = 'final' then
    return v_state || jsonb_build_object('awards', (
      select jsonb_build_object(
        -- most right guesses, and the author whom the smallest share of guesses caught
        'detective', (select jsonb_build_object('id', k.player_id, 'count', count(*))
                        from private.picks k join private.questions q on q.id = k.question_id
                       where q.room_id = v_room.id and q.turn is not null
                         and k.guess_id = q.author_id and k.player_id <> q.author_id
                       group by k.player_id order by count(*) desc, k.player_id limit 1),
        'mystery',   (select jsonb_build_object('id', q.author_id,
                               'caught', count(*) filter (where k.guess_id = q.author_id),
                               'guesses', count(*))
                        from private.picks k join private.questions q on q.id = k.question_id
                       where q.room_id = v_room.id and q.turn is not null
                         and k.guess_id is not null and k.player_id <> q.author_id
                       group by q.author_id
                       order by avg((k.guess_id = q.author_id)::int), count(*) desc, q.author_id limit 1))));
  end if;

  select * into v_question from private.questions
   where room_id = v_room.id and turn = v_room.turn;
  select * into v_pick from private.picks
   where question_id = v_question.id and player_id = v_me.id;

  v_state := v_state || jsonb_build_object(
    'prompt', v_question.prompt,
    'options', to_jsonb(v_question.options),
    'mine', coalesce(v_question.author_id = v_me.id, false),
    'myAnswer', v_pick.answer,
    'myGuess', v_pick.guess_id,
    'done', (select count(case when v_room.phase = 'answer' then answer else guess_id end)
               from private.picks where question_id = v_question.id));

  if v_room.phase = 'reveal' then
    v_state := v_state || jsonb_build_object(
      'correct', v_question.correct,
      'authorId', v_question.author_id,
      -- the author's bluff taps are left out of both tallies
      'answerCounts', (
        select jsonb_agg((select count(*) from private.picks k
                           where k.question_id = v_question.id and k.answer = n
                             and k.player_id <> v_question.author_id) order by n)
          from generate_series(1, cardinality(v_question.options)) n),
      'guessCounts', coalesce((
        select jsonb_object_agg(g.guess_id, g.n) from (
          select guess_id, count(*) as n from private.picks
           where question_id = v_question.id and guess_id is not null
             and player_id <> v_question.author_id
           group by guess_id) g), '{}'));
  end if;
  return v_state;
end $$;

grant execute on function
  public.ping(),
  public.create_room(text),
  public.join_room(text, text),
  public.save_question(uuid, int, text, text[], int),
  public.remove_player(uuid, bigint),
  public.start_game(uuid, int),
  public.submit_pick(uuid, int, int, bigint),
  public.next_question(uuid, int),
  public.play_again(uuid),
  public.room_state(text, uuid)
to anon, authenticated;
