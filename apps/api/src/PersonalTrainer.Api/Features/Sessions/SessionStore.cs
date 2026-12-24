using Dapper;
using Npgsql;
using PersonalTrainer.Api.Features.Exercises;
using PersonalTrainer.Api.Features.Workouts;
using PersonalTrainer.Api.Infrastructure;

namespace PersonalTrainer.Api.Features.Sessions;

public sealed class SessionStore(NpgsqlDataSource db)
{
    private sealed record SessionRow(
        Guid Id, Guid? WorkoutId, string Name, string? Notes, DateTime StartedAt, DateTime CompletedAt);
    private sealed record SetRow(int ExercisePosition, Guid ExerciseId, string Name, int Reps, decimal WeightKg);

    public async Task<SessionPage> ListAsync(Guid userId, SessionCursor? cursor, int limit, CancellationToken ct)
    {
        await using var connection = await db.OpenConnectionAsync(ct);
        // One extra row tells us whether there is another page.
        var rows = (await connection.QueryAsync<SessionSummary>(new CommandDefinition(
            $"""
            select s.id, s.name, s.started_at, s.completed_at, totals.exercise_count, totals.set_count, totals.volume_kg
            from sessions s
            cross join lateral (
                select count(distinct exercise_position)::int as exercise_count,
                       count(*)::int as set_count,
                       coalesce(sum(reps * weight_kg), 0) as volume_kg
                from session_sets where session_id = s.id
            ) totals
            where s.owner_id = @userId
              {(cursor is null ? "" : "and (s.started_at, s.id) < (@startedAt, @id)")}
            order by s.started_at desc, s.id desc
            limit @take
            """,
            new { userId, startedAt = cursor?.StartedAt, id = cursor?.Id, take = limit + 1 }, cancellationToken: ct))).AsList();

        if (rows.Count <= limit)
        {
            return new SessionPage(rows, null);
        }

        var last = rows[limit - 1];
        return new SessionPage(rows[..limit], new SessionCursor(last.StartedAt, last.Id).ToString());
    }

    public async Task<SessionResponse?> GetAsync(Guid userId, Guid id, CancellationToken ct)
    {
        await using var connection = await db.OpenConnectionAsync(ct);
        await using var results = await connection.QueryMultipleAsync(new CommandDefinition(
            """
            select id, workout_id, name, notes, started_at, completed_at
            from sessions where id = @id and owner_id = @userId;

            select ss.exercise_position, ss.exercise_id, e.name, ss.reps, ss.weight_kg
            from session_sets ss
            join sessions s on s.id = ss.session_id
            join exercises e on e.id = ss.exercise_id
            where s.id = @id and s.owner_id = @userId
            order by ss.exercise_position, ss.set_position;
            """,
            new { id, userId }, cancellationToken: ct));

        if (await results.ReadSingleOrDefaultAsync<SessionRow>() is not { } session)
        {
            return null;
        }

        var exercises = (await results.ReadAsync<SetRow>())
            .GroupBy(row => (row.ExercisePosition, row.ExerciseId, row.Name))
            .Select(group => new SessionExerciseResponse(
                group.Key.ExerciseId, group.Key.Name, [.. group.Select(row => new PerformedSet(row.Reps, row.WeightKg))]));
        return new SessionResponse(
            session.Id, session.WorkoutId, session.Name, session.Notes, session.StartedAt, session.CompletedAt, [.. exercises]);
    }

    /// <summary>
    /// Creates or replaces a session. The app picks the id, so retrying after a lost connection never duplicates it.
    /// </summary>
    public async Task<SaveResult> SaveAsync(Guid userId, Guid id, SaveSessionRequest request, CancellationToken ct)
    {
        await using var connection = await db.OpenConnectionAsync(ct);
        await using var transaction = await connection.BeginTransactionAsync(ct);

        // The workout link is dropped if the workout was deleted while the session was still offline.
        var saved = await connection.ExecuteAsync(new CommandDefinition(
            """
            insert into sessions (id, owner_id, workout_id, name, notes, started_at, completed_at)
            values (@id, @userId, (select w.id from workouts w where w.id = @workoutId and w.owner_id = @userId),
                    @name, @notes, @startedAt, @completedAt)
            on conflict (id) do update
            set workout_id = excluded.workout_id, name = excluded.name, notes = excluded.notes,
                started_at = excluded.started_at, completed_at = excluded.completed_at
            where sessions.owner_id = excluded.owner_id
            """,
            new
            {
                id,
                userId,
                workoutId = request.WorkoutId,
                name = request.Name.Trim(),
                notes = request.Notes,
                startedAt = request.StartedAt.UtcDateTime,
                completedAt = request.CompletedAt.UtcDateTime,
            },
            transaction, cancellationToken: ct));
        if (saved == 0)
        {
            return SaveResult.NotFound;
        }

        if (!await ExerciseStore.AreAccessibleAsync(
            connection, transaction, userId, request.Exercises.Select(e => e.ExerciseId), ct))
        {
            return SaveResult.UnknownExercise;
        }

        var sets = request.Exercises
            .SelectMany((exercise, exercisePosition) => exercise.Sets.Select(
                (set, setPosition) => (exercisePosition, setPosition, exercise.ExerciseId, set.Reps, set.WeightKg)))
            .ToList();
        await connection.ExecuteAsync(new CommandDefinition(
            """
            delete from session_sets where session_id = @id;

            insert into session_sets (session_id, exercise_position, set_position, exercise_id, reps, weight_kg)
            select @id, * from unnest(@exercisePositions, @setPositions, @exerciseIds, @reps, @weights);
            """,
            new
            {
                id,
                exercisePositions = sets.Select(s => s.exercisePosition).ToArray(),
                setPositions = sets.Select(s => s.setPosition).ToArray(),
                exerciseIds = sets.Select(s => s.ExerciseId).ToArray(),
                reps = sets.Select(s => s.Reps).ToArray(),
                weights = sets.Select(s => s.WeightKg).ToArray(),
            },
            transaction, cancellationToken: ct));

        await transaction.CommitAsync(ct);
        return SaveResult.Saved;
    }

    public async Task<bool> DeleteAsync(Guid userId, Guid id, CancellationToken ct)
    {
        await using var connection = await db.OpenConnectionAsync(ct);
        return await connection.ExecuteAsync(new CommandDefinition(
            "delete from sessions where id = @id and owner_id = @userId", new { id, userId }, cancellationToken: ct)) > 0;
    }
}
