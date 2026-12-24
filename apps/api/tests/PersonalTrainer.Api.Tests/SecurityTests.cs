using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using Microsoft.IdentityModel.Tokens;
using PersonalTrainer.Api.Features.Exercises;

namespace PersonalTrainer.Api.Tests;

public sealed class SecurityTests(ApiFixture api)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData("GET", "/v1/exercises")]
    [InlineData("GET", "/v1/workouts")]
    [InlineData("GET", "/v1/sessions")]
    [InlineData("DELETE", "/v1/me")]
    public async Task Requests_without_a_token_are_rejected(string method, string path)
    {
        using var client = api.CreateClient();
        using var response = await client.SendAsync(new HttpRequestMessage(new HttpMethod(method), path), Ct);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    public static TheoryData<string> BadTokens => ["audience", "issuer", "expired", "key"];

    [Theory]
    [MemberData(nameof(BadTokens))]
    public async Task Invalid_tokens_are_rejected(string problem)
    {
        var token = problem switch
        {
            "audience" => api.CreateToken(audience: "https://other.test"),
            "issuer" => api.CreateToken(issuer: "https://evil.test/"),
            "expired" => api.CreateToken(expires: DateTime.UtcNow.AddHours(-1)),
            _ => api.CreateToken(key: new RsaSecurityKey(RSA.Create(2048))),
        };
        using var client = api.CreateClientWithToken(token);
        using var response = await client.GetAsync("/v1/exercises", Ct);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Users_cannot_reach_each_others_data()
    {
        using var owner = api.CreateNewUser();
        using var stranger = api.CreateNewUser();
        var created = await owner.PostAsJsonAsync("/v1/exercises", new { name = "Secret Lift", muscleGroup = "legs" }, Ct);
        var exercise = (await created.Content.ReadFromJsonAsync<ExerciseResponse>(ApiFixture.Json, Ct))!;
        var workout = Payloads.Workout(exercise.Id);
        var workoutUrl = (await owner.PostAsJsonAsync("/v1/workouts", workout, Ct)).Headers.Location!;
        var sessionUrl = $"/v1/sessions/{Guid.CreateVersion7()}";
        (await owner.PutAsJsonAsync(sessionUrl, Payloads.Session(exercise.Id), Ct)).EnsureSuccessStatusCode();
        var builtIn = await ApiFixture.GetBuiltInExerciseAsync(stranger);

        Assert.Equal(HttpStatusCode.NotFound, (await stranger.GetAsync(workoutUrl, Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.PutAsJsonAsync(workoutUrl, Payloads.Workout(builtIn.Id), Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.DeleteAsync(workoutUrl, Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.GetAsync(sessionUrl, Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.PutAsJsonAsync(sessionUrl, Payloads.Session(builtIn.Id), Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.DeleteAsync(sessionUrl, Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.GetAsync($"/v1/exercises/{exercise.Id}/progress", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.DeleteAsync($"/v1/exercises/{exercise.Id}", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await stranger.PostAsJsonAsync("/v1/workouts", workout, Ct)).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await owner.GetAsync(workoutUrl, Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.GetAsync(sessionUrl, Ct)).StatusCode);
    }

    [Fact]
    public async Task Built_in_exercises_cannot_be_deleted()
    {
        using var client = api.CreateNewUser();
        var builtIn = await ApiFixture.GetBuiltInExerciseAsync(client);
        Assert.Equal(HttpStatusCode.NotFound, (await client.DeleteAsync($"/v1/exercises/{builtIn.Id}", Ct)).StatusCode);
    }

    [Fact]
    public async Task Health_checks_are_public()
    {
        using var client = api.CreateClient();
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/health/live", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/health/ready", Ct)).StatusCode);
    }
}
