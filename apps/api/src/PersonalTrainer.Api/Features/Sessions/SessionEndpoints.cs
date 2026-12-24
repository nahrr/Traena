using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Http.HttpResults;
using PersonalTrainer.Api.Features.Exercises;
using PersonalTrainer.Api.Infrastructure;

namespace PersonalTrainer.Api.Features.Sessions;

public static class SessionEndpoints
{
    public static void MapSessions(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/sessions").WithTags("Sessions");

        group.MapGet("/", async Task<Results<Ok<SessionPage>, ValidationProblem>> (
            string? cursor, [Range(1, 100)] int? limit, CurrentUser user, SessionStore store, CancellationToken ct) =>
        {
            SessionCursor? position = null;
            if (cursor is not null)
            {
                if (!SessionCursor.TryParse(cursor, out var parsed))
                {
                    return TypedResults.ValidationProblem(
                        new Dictionary<string, string[]> { ["cursor"] = ["The cursor is not valid."] });
                }

                position = parsed;
            }

            return TypedResults.Ok(await store.ListAsync(await user.GetIdAsync(ct), position, limit ?? 20, ct));
        });

        group.MapGet("/{id:guid}", async Task<Results<Ok<SessionResponse>, NotFound>> (
            Guid id, CurrentUser user, SessionStore store, CancellationToken ct) =>
            await store.GetAsync(await user.GetIdAsync(ct), id, ct) is { } session
                ? TypedResults.Ok(session)
                : TypedResults.NotFound());

        group.MapPut("/{id:guid}", async Task<Results<NoContent, NotFound, ValidationProblem>> (
            Guid id, SaveSessionRequest request, CurrentUser user, SessionStore store, CancellationToken ct) =>
            await store.SaveAsync(await user.GetIdAsync(ct), id, request, ct) switch
            {
                SaveResult.Saved => TypedResults.NoContent(),
                SaveResult.UnknownExercise => ExerciseEndpoints.UnknownExercise(),
                _ => TypedResults.NotFound(),
            });

        group.MapDelete("/{id:guid}", async Task<Results<NoContent, NotFound>> (
            Guid id, CurrentUser user, SessionStore store, CancellationToken ct) =>
            await store.DeleteAsync(await user.GetIdAsync(ct), id, ct) ? TypedResults.NoContent() : TypedResults.NotFound());
    }
}
