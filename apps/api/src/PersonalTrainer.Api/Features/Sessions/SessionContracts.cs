using System.ComponentModel.DataAnnotations;
using PersonalTrainer.Api.Infrastructure;
using PersonalTrainer.Api.Features.Workouts;

namespace PersonalTrainer.Api.Features.Sessions;

public sealed record SaveSessionRequest : IValidatableObject
{
    public Guid? WorkoutId { get; init; }

    [Required, StringLength(80)]
    public required string Name { get; init; }

    [StringLength(1000)]
    public string? Notes { get; init; }

    public required DateTimeOffset StartedAt { get; init; }

    public required DateTimeOffset CompletedAt { get; init; }

    [MinLength(1), MaxLength(50), NoNullItems]
    public required IReadOnlyList<SessionExerciseRequest> Exercises { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        // Postgres would store DateTime.MinValue as "-infinity".
        if (StartedAt.Year < 1970)
        {
            yield return new ValidationResult("The start time is not valid.", [nameof(StartedAt)]);
        }

        if (CompletedAt < StartedAt)
        {
            yield return new ValidationResult("A session cannot end before it starts.", [nameof(CompletedAt)]);
        }
    }
}

public sealed record SessionExerciseRequest
{
    public required Guid ExerciseId { get; init; }

    [MinLength(1), MaxLength(30), NoNullItems]
    public required IReadOnlyList<SetRequest> Sets { get; init; }
}

public sealed record SetRequest
{
    [Range(1, 1000)]
    public required int Reps { get; init; }

    [Range(0d, 1500d)]
    public required decimal WeightKg { get; init; }
}

public sealed record SessionSummary(
    Guid Id, string Name, DateTime StartedAt, DateTime CompletedAt, int ExerciseCount, int SetCount, decimal VolumeKg);

/// <param name="NextCursor">Pass as <c>cursor</c> to get the next page. Null on the last page.</param>
public sealed record SessionPage(IReadOnlyList<SessionSummary> Items, string? NextCursor);

public sealed record SessionResponse(
    Guid Id, Guid? WorkoutId, string Name, string? Notes, DateTime StartedAt, DateTime CompletedAt, IReadOnlyList<SessionExerciseResponse> Exercises);

public sealed record SessionExerciseResponse(Guid ExerciseId, string Name, IReadOnlyList<PerformedSet> Sets);
