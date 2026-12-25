create table users (
    id           uuid primary key,
    auth_subject text        not null unique,
    created_at   timestamptz not null default now()
);

-- owner_id is null for the built-in catalogue shared by everyone.
create table exercises (
    id           uuid primary key,
    owner_id     uuid references users (id) on delete cascade,
    name         text        not null check (char_length(name) between 1 and 80),
    muscle_group text        not null check (muscle_group in
        ('Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'FullBody')),
    archived_at  timestamptz,
    created_at   timestamptz not null default now()
);

create unique index exercises_owner_name on exercises (owner_id, lower(name)) nulls not distinct
    where archived_at is null;

-- A workout is a reusable plan. A session is one time it was performed.
create table workouts (
    id         uuid primary key,
    owner_id   uuid        not null references users (id) on delete cascade,
    name       text        not null check (char_length(name) between 1 and 80),
    notes      text check (char_length(notes) <= 1000),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index workouts_owner on workouts (owner_id, lower(name));

create table workout_exercises (
    workout_id       uuid    not null references workouts (id) on delete cascade,
    position         integer not null check (position >= 0),
    exercise_id      uuid    not null references exercises (id),
    target_sets      integer not null check (target_sets between 1 and 30),
    target_reps      integer not null check (target_reps between 1 and 1000),
    target_weight_kg numeric(6, 2) check (target_weight_kg between 0 and 1500),
    rest_seconds     integer not null check (rest_seconds between 0 and 1800),
    primary key (workout_id, position)
);

create index workout_exercises_exercise on workout_exercises (exercise_id);

create table sessions (
    id           uuid primary key,
    owner_id     uuid        not null references users (id) on delete cascade,
    workout_id   uuid references workouts (id) on delete set null,
    name         text        not null check (char_length(name) between 1 and 80),
    notes        text check (char_length(notes) <= 1000),
    started_at   timestamptz not null,
    completed_at timestamptz not null,
    check (completed_at >= started_at)
);

create index sessions_owner_started on sessions (owner_id, started_at desc, id desc);
create index sessions_workout on sessions (workout_id);

create table session_sets (
    session_id        uuid    not null references sessions (id) on delete cascade,
    exercise_position integer not null check (exercise_position >= 0),
    set_position      integer not null check (set_position >= 0),
    exercise_id       uuid    not null references exercises (id),
    reps              integer not null check (reps between 1 and 1000),
    weight_kg         numeric(6, 2) not null check (weight_kg between 0 and 1500),
    primary key (session_id, exercise_position, set_position)
);

create index session_sets_exercise on session_sets (exercise_id, session_id);
