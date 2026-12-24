namespace PersonalTrainer.Api.Tests;

internal static class Payloads
{
    public static readonly DateTimeOffset Start = new(2026, 1, 10, 18, 0, 0, TimeSpan.FromHours(1));

    public static object Workout(params Guid[] exerciseIds) => new
    {
        name = "Push day",
        notes = (string?)null,
        exercises = exerciseIds.Select(exerciseId =>
            new { exerciseId, targetSets = 3, targetReps = 8, targetWeightKg = 62.5, restSeconds = 90 }),
    };

    public static object Session(
        Guid exerciseId, (int Reps, decimal WeightKg)[]? sets = null, DateTimeOffset? startedAt = null, Guid? workoutId = null) => new
        {
            workoutId,
            name = "Push day",
            startedAt = startedAt ?? Start,
            completedAt = (startedAt ?? Start).AddHours(1),
            exercises = new[]
            {
                new { exerciseId, sets = (sets ?? [(8, 60m)]).Select(s => new { reps = s.Reps, weightKg = s.WeightKg }) },
            },
        };
}
