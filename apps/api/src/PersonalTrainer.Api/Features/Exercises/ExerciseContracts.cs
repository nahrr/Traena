using System.ComponentModel.DataAnnotations;

namespace PersonalTrainer.Api.Features.Exercises;

public enum MuscleGroup { Chest, Back, Shoulders, Arms, Legs, Core, FullBody }

public sealed record SaveExerciseRequest
{
    [Required, StringLength(80)]
    public required string Name { get; init; }

    public required MuscleGroup MuscleGroup { get; init; }
}

public sealed record ExerciseResponse(Guid Id, string Name, MuscleGroup MuscleGroup, bool IsCustom);

/// <param name="EstimatedOneRepMaxKg">Best Epley estimate: weight × (1 + reps / 30).</param>
public sealed record ProgressPoint(
    Guid SessionId, DateTime PerformedAt, decimal TopWeightKg, decimal EstimatedOneRepMaxKg, decimal VolumeKg, int TotalReps);

/// <param name="Points">The most recent sessions, oldest first.</param>
public sealed record ExerciseProgressResponse(
    ExerciseResponse Exercise, int SessionCount, decimal? BestWeightKg, decimal? BestEstimatedOneRepMaxKg, IReadOnlyList<ProgressPoint> Points);
