using Dapper;
using Npgsql;
using PersonalTrainer.Api.Infrastructure;

namespace PersonalTrainer.Api.Features.Account;

public static class AccountEndpoints
{
    public static void MapAccount(this IEndpointRouteBuilder routes) =>
        routes.MapDelete("/me", async (CurrentUser user, NpgsqlDataSource db, CancellationToken ct) =>
        {
            var userId = await user.GetIdAsync(ct);
            await using var connection = await db.OpenConnectionAsync(ct);
            await using var transaction = await connection.BeginTransactionAsync(ct);
            // Sessions and workouts go first because they reference the user's own exercises.
            await connection.ExecuteAsync(new CommandDefinition(
                """
                delete from sessions where owner_id = @userId;
                delete from workouts where owner_id = @userId;
                delete from users where id = @userId;
                """,
                new { userId }, transaction, cancellationToken: ct));
            await transaction.CommitAsync(ct);
            return TypedResults.NoContent();
        })
        .WithTags("Account")
        .WithSummary("Deletes all of the user's training data. The Auth0 login itself is not removed.");
}
