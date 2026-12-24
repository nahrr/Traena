using Dapper;
using Npgsql;

namespace PersonalTrainer.Api.Infrastructure;

/// <summary>Maps the token's subject to our own user id, creating the user on first use.</summary>
public sealed class CurrentUser(IHttpContextAccessor accessor, NpgsqlDataSource db)
{
    public async Task<Guid> GetIdAsync(CancellationToken ct)
    {
        var subject = accessor.HttpContext?.User.FindFirst("sub")?.Value
            ?? throw new InvalidOperationException("Authenticated request has no 'sub' claim.");

        await using var connection = await db.OpenConnectionAsync(ct);

        const string find = "select id from users where auth_subject = @subject";
        var existing = await connection.QuerySingleOrDefaultAsync<Guid?>(
            new CommandDefinition(find, new { subject }, cancellationToken: ct));
        if (existing is { } id)
        {
            return id;
        }

        // Two first requests can race, so ignore the conflict and read back whichever row won.
        await connection.ExecuteAsync(new CommandDefinition(
            "insert into users (id, auth_subject) values (@id, @subject) on conflict (auth_subject) do nothing",
            new { id = Guid.CreateVersion7(), subject }, cancellationToken: ct));
        return await connection.QuerySingleAsync<Guid>(
            new CommandDefinition(find, new { subject }, cancellationToken: ct));
    }
}
