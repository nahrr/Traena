using Dapper;
using Npgsql;
using PersonalTrainer.Api.Features.Exercises;
using PersonalTrainer.Api.Infrastructure;

namespace PersonalTrainer.Api.Features.Workouts;

public sealed class WorkoutStore(NpgsqlDataSource db)
{
    private sealed record WorkoutRow(Guid Id, string Name, string? Notes);
    private sealed record ExerciseRow(
        Guid ExerciseId, string Name, int TargetSets, int TargetReps, decimal? TargetWeightKg, int RestSeconds);
    private sealed record LastSetRow(Guid ExerciseId, int ExercisePosition, int Reps, decimal WeightKg);

    public async Task<IReadOnlyList<WorkoutSummary>> ListAsync(Guid userId, CancellationToken ct)
    {
        await using var connection = await db.OpenConnectionAsync(ct);
        var rows = await connection.QueryAsync<WorkoutSummary>(new CommandDefinition(
            """
            select w.id, w.name,
                   (select count(*)::int from workout_exercises we where we.workout_id = w.id) as exercise_count,
                   (select max(s.started_at) from sessions s where s.workout_id = w.id) as last_performed_at
            from workouts w
            where w.owner_id = @userId
            order by lower(w.name), w.id
            """,
            new { userId }, cancellationToken: ct));
        return rows.AsList();
    }

    public async Task<WorkoutResponse?> GetAsync(Guid userId, Guid id, CancellationToken ct)
    {
        await using var connection = await db.OpenConnectionAsync(ct);
        await using var results = await connection.QueryMultipleAsync(new CommandDefinition(
            """
            select id, name, notes from workouts where id = @id and owner_id = @userId;

            select we.exercise_id, e.name, we.target_sets, we.target_reps, we.target_weight_kg, we.rest_seconds
            from workout_exercises we
            join workouts w on w.id = we.workout_id
            join exercises e on e.id = we.exercise_id
            where w.id = @id and w.owner_id = @userId
            order by we.position;

            select ss.exercise_id, ss.exercise_position, ss.reps, ss.weight_kg
            from (select distinct exercise_id from workout_exercises where workout_id = @id) used
            cross join lateral (
                select s.id from sessions s
                where s.owner_id = @userId
                  and exists (select 1 from session_sets x where x.session_id = s.id and x.exercise_id = used.exercise_id)
                order by s.started_at desc, s.id desc
                limit 1
            ) latest
            join session_sets ss on ss.session_id = latest.id and ss.exercise_id = used.exercise_id
            order by ss.exercise_position, ss.set_position;
            """,
            new { id, userId }, cancellationToken: ct));

        if (await results.ReadSingleOrDefaultAsync<WorkoutRow>() is not { } workout)
        {
            return null;
        }

        var exercises = (await results.ReadAsync<ExerciseRow>()).AsList();
        var lastSets = (await results.ReadAsync<LastSetRow>())
            .GroupBy(row => (row.ExerciseId, row.ExercisePosition), row => new PerformedSet(row.Reps, row.WeightKg))
            .ToLookup(sets => sets.Key.ExerciseId, sets => sets.ToArray());

        // An exercise can be in a workout twice, such as heavy and then light. Each use continues from its own
        // sets last time, or from the closest earlier use when there were fewer of them.
        var timesUsed = new Dictionary<Guid, int>();
        PerformedSet[] TakeLastSets(Guid exerciseId)
        {
            var use = timesUsed.GetValueOrDefault(exerciseId);
            timesUsed[exerciseId] = use + 1;
            return lastSets[exerciseId].Take(use + 1).LastOrDefault() ?? [];
        }

        return new WorkoutResponse(workout.Id, workout.Name, workout.Notes, [.. exercises.Select(e => new WorkoutExerciseResponse(
            e.ExerciseId, e.Name, e.TargetSets, e.TargetReps, e.TargetWeightKg, e.RestSeconds, TakeLastSets(e.ExerciseId)))]);
    }

    public Task<SaveResult> CreateAsync(Guid userId, Guid id, SaveWorkoutRequest request, CancellationToken ct) =>
        SaveAsync(
            "insert into workouts (id, owner_id, name, notes) values (@id, @userId, @name, @notes)",
            userId, id, request, ct);

    public Task<SaveResult> UpdateAsync(Guid userId, Guid id, SaveWorkoutRequest request, CancellationToken ct) =>
        SaveAsync(
            "update workouts set name = @name, notes = @notes, updated_at = now() where id = @id and owner_id = @userId",
            userId, id, request, ct);

    public async Task<bool> DeleteAsync(Guid userId, Guid id, CancellationToken ct)
    {
        await using var connection = await db.OpenConnectionAsync(ct);
        return await connection.ExecuteAsync(new CommandDefinition(
            "delete from workouts where id = @id and owner_id = @userId", new { id, userId }, cancellationToken: ct)) > 0;
    }

    private async Task<SaveResult> SaveAsync(
        string saveWorkoutSql, Guid userId, Guid id, SaveWorkoutRequest request, CancellationToken ct)
    {
        await using var connection = await db.OpenConnectionAsync(ct);
        await using var transaction = await connection.BeginTransactionAsync(ct);

        var saved = await connection.ExecuteAsync(new CommandDefinition(
            saveWorkoutSql, new { id, userId, name = request.Name.Trim(), notes = request.Notes }, transaction, cancellationToken: ct));
        if (saved == 0)
        {
            return SaveResult.NotFound;
        }

        var exercises = request.Exercises;
        if (!await ExerciseStore.AreAccessibleAsync(connection, transaction, userId, exercises.Select(e => e.ExerciseId), ct))
        {
            return SaveResult.UnknownExercise;
        }

        await connection.ExecuteAsync(new CommandDefinition(
            """
            delete from workout_exercises where workout_id = @id;

            insert into workout_exercises
                (workout_id, position, exercise_id, target_sets, target_reps, target_weight_kg, rest_seconds)
            select @id, * from unnest(@positions, @exerciseIds, @sets, @reps, @weights, @rests);
            """,
            new
            {
                id,
                positions = Enumerable.Range(0, exercises.Count).ToArray(),
                exerciseIds = exercises.Select(e => e.ExerciseId).ToArray(),
                sets = exercises.Select(e => e.TargetSets).ToArray(),
                reps = exercises.Select(e => e.TargetReps).ToArray(),
                weights = exercises.Select(e => e.TargetWeightKg).ToArray(),
                rests = exercises.Select(e => e.RestSeconds).ToArray(),
            },
            transaction, cancellationToken: ct));

        await transaction.CommitAsync(ct);
        return SaveResult.Saved;
    }
}
