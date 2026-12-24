using Microsoft.AspNetCore.Http.HttpResults;
using PersonalTrainer.Api.Infrastructure;

namespace PersonalTrainer.Api.Features.Exercises;

public static class ExerciseEndpoints
{
    public static void MapExercises(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/exercises").WithTags("Exercises");

        group.MapGet("/", async (CurrentUser user, ExerciseStore store, CancellationToken ct) =>
            TypedResults.Ok(await store.ListAsync(await user.GetIdAsync(ct), ct)));

        group.MapPost("/", async Task<Results<Created<ExerciseResponse>, ProblemHttpResult>> (
            SaveExerciseRequest request, CurrentUser user, ExerciseStore store, CancellationToken ct) =>
            await store.CreateAsync(await user.GetIdAsync(ct), request, ct) is { } created
                ? TypedResults.Created($"/v1/exercises/{created.Id}/progress", created)
                : TypedResults.Problem("You already have an exercise with that name.", statusCode: StatusCodes.Status409Conflict))
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapDelete("/{id:guid}", async Task<Results<NoContent, NotFound>> (
            Guid id, CurrentUser user, ExerciseStore store, CancellationToken ct) =>
            await store.ArchiveAsync(await user.GetIdAsync(ct), id, ct) ? TypedResults.NoContent() : TypedResults.NotFound());

        group.MapGet("/{id:guid}/progress", async Task<Results<Ok<ExerciseProgressResponse>, NotFound>> (
            Guid id, CurrentUser user, ExerciseStore store, CancellationToken ct) =>
            await store.GetProgressAsync(await user.GetIdAsync(ct), id, ct) is { } progress
                ? TypedResults.Ok(progress)
                : TypedResults.NotFound());
    }

    public static ValidationProblem UnknownExercise() => TypedResults.ValidationProblem(
        new Dictionary<string, string[]> { ["exercises"] = ["One or more exercises do not exist."] });
}
