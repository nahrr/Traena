using Microsoft.AspNetCore.Http.HttpResults;
using PersonalTrainer.Api.Infrastructure;

namespace PersonalTrainer.Api.Features.Workouts;

public static class WorkoutEndpoints
{
    public static void MapWorkouts(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/workouts").WithTags("Workouts");

        group.MapGet("/", async (CurrentUser user, WorkoutStore store, CancellationToken ct) =>
            TypedResults.Ok(await store.ListAsync(await user.GetIdAsync(ct), ct)));

        group.MapGet("/{id:guid}", async Task<Results<Ok<WorkoutResponse>, NotFound>> (
            Guid id, CurrentUser user, WorkoutStore store, CancellationToken ct) =>
            await store.GetAsync(await user.GetIdAsync(ct), id, ct) is { } workout
                ? TypedResults.Ok(workout)
                : TypedResults.NotFound());

        group.MapPost("/", async Task<Results<Created<WorkoutResponse>, ValidationProblem>> (
            SaveWorkoutRequest request, CurrentUser user, WorkoutStore store, CancellationToken ct) =>
        {
            var userId = await user.GetIdAsync(ct);
            var id = Guid.CreateVersion7();
            return await store.CreateAsync(userId, id, request, ct) == SaveResult.UnknownExercise
                ? UnknownExercise()
                : TypedResults.Created($"/v1/workouts/{id}", await store.GetAsync(userId, id, ct));
        });

        group.MapPut("/{id:guid}", async Task<Results<NoContent, NotFound, ValidationProblem>> (
            Guid id, SaveWorkoutRequest request, CurrentUser user, WorkoutStore store, CancellationToken ct) =>
            await store.UpdateAsync(await user.GetIdAsync(ct), id, request, ct) switch
            {
                SaveResult.Saved => TypedResults.NoContent(),
                SaveResult.UnknownExercise => UnknownExercise(),
                _ => TypedResults.NotFound(),
            });

        group.MapDelete("/{id:guid}", async Task<Results<NoContent, NotFound>> (
            Guid id, CurrentUser user, WorkoutStore store, CancellationToken ct) =>
            await store.DeleteAsync(await user.GetIdAsync(ct), id, ct) ? TypedResults.NoContent() : TypedResults.NotFound());
    }

    public static ValidationProblem UnknownExercise() => TypedResults.ValidationProblem(
        new Dictionary<string, string[]> { ["exercises"] = ["One or more exercises do not exist."] });
}
