using Dapper;
using Npgsql;

namespace PersonalTrainer.Api.Features.Exercises;

public sealed class ExerciseStore(NpgsqlDataSource db)
{
    private const int MaxProgressPoints = 200;
    private const string Columns = "id, name, muscle_group, owner_id is not null as is_custom";

    public async Task<IReadOnlyList<ExerciseResponse>> ListAsync(Guid userId, CancellationToken ct)
    {
        await using var connection = await db.OpenConnectionAsync(ct);
        var rows = await connection.QueryAsync<ExerciseResponse>(new CommandDefinition(
            $"""
            select {Columns} from exercises
            where (owner_id is null or owner_id = @userId) and archived_at is null
            order by lower(name), id
            """,
            new { userId }, cancellationToken: ct));
        return rows.AsList();
    }

    /// <returns>Null when the user already has an exercise with that name.</returns>
    public async Task<ExerciseResponse?> CreateAsync(Guid userId, SaveExerciseRequest request, CancellationToken ct)
    {
        await using var connection = await db.OpenConnectionAsync(ct);
        return await connection.QuerySingleOrDefaultAsync<ExerciseResponse>(new CommandDefinition(
            $"""
            insert into exercises (id, owner_id, name, muscle_group)
            values (@id, @userId, @name, @muscleGroup)
            on conflict do nothing
            returning {Columns}
            """,
            new { id = Guid.CreateVersion7(), userId, name = request.Name.Trim(), muscleGroup = request.MuscleGroup.ToString() },
            cancellationToken: ct));
    }

    /// <summary>Archives instead of deleting, so past sessions keep their exercise.</summary>
    public async Task<bool> ArchiveAsync(Guid userId, Guid id, CancellationToken ct)
    {
        await using var connection = await db.OpenConnectionAsync(ct);
        return await connection.ExecuteAsync(new CommandDefinition(
            "update exercises set archived_at = now() where id = @id and owner_id = @userId and archived_at is null",
            new { id, userId }, cancellationToken: ct)) > 0;
    }

    public async Task<ExerciseProgressResponse?> GetProgressAsync(Guid userId, Guid id, CancellationToken ct)
    {
        await using var connection = await db.OpenConnectionAsync(ct);
        var exercise = await connection.QuerySingleOrDefaultAsync<ExerciseResponse>(new CommandDefinition(
            $"select {Columns} from exercises where id = @id and (owner_id is null or owner_id = @userId)",
            new { id, userId }, cancellationToken: ct));
        if (exercise is null)
        {
            return null;
        }

        const string perSession =
            """
            with per_session as (
                select s.id as session_id,
                       s.started_at as performed_at,
                       max(ss.weight_kg) as top_weight_kg,
                       round(max(case when ss.reps = 1 then ss.weight_kg else ss.weight_kg * (1 + ss.reps / 30.0) end), 1)
                           as estimated_one_rep_max_kg,
                       sum(ss.weight_kg * ss.reps) as volume_kg,
                       sum(ss.reps)::int as total_reps
                from session_sets ss
                join sessions s on s.id = ss.session_id
                where ss.exercise_id = @id and s.owner_id = @userId
                group by s.id
            )
            """;
        await using var results = await connection.QueryMultipleAsync(new CommandDefinition(
            $"""
            {perSession}
            select count(*)::int as session_count, max(top_weight_kg) as weight, max(estimated_one_rep_max_kg) as one_rep_max
            from per_session;

            {perSession}
            select * from (select * from per_session order by performed_at desc limit {MaxProgressPoints}) recent
            order by performed_at;
            """,
            new { id, userId }, cancellationToken: ct));

        var (count, weight, oneRepMax) = await results.ReadSingleAsync<(int, decimal?, decimal?)>();
        var points = (await results.ReadAsync<ProgressPoint>()).AsList();
        return new ExerciseProgressResponse(exercise, count, weight, oneRepMax, points);
    }

    /// <summary>
    /// True when every exercise is built in or owned by the user. Archived ones are allowed, since
    /// an offline session or an older workout can still refer to them.
    /// </summary>
    public static async Task<bool> AreAccessibleAsync(
        NpgsqlConnection connection, NpgsqlTransaction transaction, Guid userId, IEnumerable<Guid> exerciseIds, CancellationToken ct)
    {
        var ids = exerciseIds.Distinct().ToArray();
        var found = await connection.ExecuteScalarAsync<int>(new CommandDefinition(
            "select count(*)::int from exercises where id = any(@ids) and (owner_id is null or owner_id = @userId)",
            new { ids, userId }, transaction, cancellationToken: ct));
        return found == ids.Length;
    }
}
