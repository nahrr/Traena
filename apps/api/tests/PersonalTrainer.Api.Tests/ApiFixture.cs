using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using PersonalTrainer.Api.Features.Exercises;
using PersonalTrainer.Api.Infrastructure;
using PersonalTrainer.Api.Tests;
using Testcontainers.PostgreSql;

[assembly: AssemblyFixture(typeof(ApiFixture))]

namespace PersonalTrainer.Api.Tests;

/// <summary>
/// Runs the API as in production against a real Postgres. Uses a container, or the server in
/// TEST_DATABASE (a connection string) when that is set. Tests are isolated by using a new user each.
/// </summary>
public sealed class ApiFixture : WebApplicationFactory<Program>, IAsyncLifetime
{
    private const string Issuer = "https://issuer.test/";
    private const string Audience = "https://api.test";

    private readonly RsaSecurityKey _signingKey = new(RSA.Create(2048));
    private PostgreSqlContainer? _container;
    private string _connectionString = "";

    public static JsonSerializerOptions Json { get; } = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) },
    };

    public async ValueTask InitializeAsync()
    {
        if (Environment.GetEnvironmentVariable("TEST_DATABASE") is { Length: > 0 } server)
        {
            var database = $"test_{Guid.NewGuid():N}";
            await using var admin = NpgsqlDataSource.Create(server);
            await using var create = admin.CreateCommand($"create database {database}");
            await create.ExecuteNonQueryAsync();
            _connectionString = new NpgsqlConnectionStringBuilder(server) { Database = database }.ConnectionString;
        }
        else
        {
            _container = new PostgreSqlBuilder("postgres:18-alpine").Build();
            await _container.StartAsync();
            _connectionString = _container.GetConnectionString();
        }

        DatabaseMigrator.Migrate(_connectionString);
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Production");
        builder.UseSetting("ConnectionStrings:Database", _connectionString);
        builder.UseSetting("Authentication:Schemes:Bearer:Authority", Issuer);
        builder.UseSetting("Authentication:Schemes:Bearer:ValidAudiences:0", Audience);
        // Only the source of the signing key is replaced. The real token validation still runs.
        builder.ConfigureTestServices(services => services.PostConfigure<JwtBearerOptions>(
            JwtBearerDefaults.AuthenticationScheme,
            options =>
            {
                var configuration = new OpenIdConnectConfiguration { Issuer = Issuer };
                configuration.SigningKeys.Add(_signingKey);
                options.ConfigurationManager = new StaticConfigurationManager<OpenIdConnectConfiguration>(configuration);
            }));
    }

    public string CreateToken(
        string? subject = null, string audience = Audience, string issuer = Issuer, DateTime? expires = null, SecurityKey? key = null) =>
        new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = issuer,
            Audience = audience,
            NotBefore = DateTime.UtcNow.AddHours(-2),
            Expires = expires ?? DateTime.UtcNow.AddHours(1),
            Subject = new ClaimsIdentity([new Claim("sub", subject ?? $"auth0|{Guid.NewGuid():N}")]),
            SigningCredentials = new SigningCredentials(key ?? _signingKey, SecurityAlgorithms.RsaSha256),
        });

    public HttpClient CreateClientWithToken(string token)
    {
        var client = CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    public HttpClient CreateNewUser() => CreateClientWithToken(CreateToken());

    public static async Task<ExerciseResponse> GetBuiltInExerciseAsync(HttpClient client, string name = "Bench Press")
    {
        var exercises = await client.GetFromJsonAsync<List<ExerciseResponse>>("/v1/exercises", Json, TestContext.Current.CancellationToken);
        return exercises!.Single(e => e.Name == name && !e.IsCustom);
    }

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        if (_container is not null)
        {
            await _container.DisposeAsync();
        }
        else if (_connectionString.Length > 0)
        {
            var database = new NpgsqlConnectionStringBuilder(_connectionString).Database;
            await using var admin = NpgsqlDataSource.Create(Environment.GetEnvironmentVariable("TEST_DATABASE")!);
            await using var drop = admin.CreateCommand($"drop database {database} with (force)");
            await drop.ExecuteNonQueryAsync();
        }
    }
}
