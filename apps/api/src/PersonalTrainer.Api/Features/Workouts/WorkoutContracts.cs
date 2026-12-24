using System.ComponentModel.DataAnnotations;
using PersonalTrainer.Api.Infrastructure;

namespace PersonalTrainer.Api.Features.Workouts;

public sealed record SaveWorkoutRequest
{
    [Required, StringLength(80)]
    public required string Name { get; init; }

    [StringLength(1000)]
    public string? Notes { get; init; }

    [MinLength(1), MaxLength(50), NoNullItems]
    public required IReadOnlyList<WorkoutExerciseRequest> Exercises { get; init; }
}

public sealed record WorkoutExerciseRequest
{
    public required Guid ExerciseId { get; init; }

    [Range(1, 30)]
    public required int TargetSets { get; init; }

    [Range(1, 1000)]
    public required int TargetReps { get; init; }

    [Range(0d, 1500d)]
    public decimal? TargetWeightKg { get; init; }

    [Range(0, 1800)]
    public required int RestSeconds { get; init; }
}

public sealed record WorkoutSummary(Guid Id, string Name, int ExerciseCount, DateTime? LastPerformedAt);

public sealed record WorkoutResponse(Guid Id, string Name, string? Notes, IReadOnlyList<WorkoutExerciseResponse> Exercises);

/// <param name="LastSets">What the user did the last time they performed this exercise, in any workout.</param>
public sealed record WorkoutExerciseResponse(
    Guid ExerciseId, string Name, int TargetSets, int TargetReps, decimal? TargetWeightKg, int RestSeconds, IReadOnlyList<PerformedSet> LastSets);

public sealed record PerformedSet(int Reps, decimal WeightKg);
