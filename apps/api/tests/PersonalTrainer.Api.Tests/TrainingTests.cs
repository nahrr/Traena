using System.Net;
using System.Net.Http.Json;
using System.Text;
using PersonalTrainer.Api.Features.Exercises;
using PersonalTrainer.Api.Features.Sessions;
using PersonalTrainer.Api.Features.Workouts;

namespace PersonalTrainer.Api.Tests;

public sealed class TrainingTests(ApiFixture api)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static async Task<T> GetAsync<T>(HttpClient client, string url) =>
        (await client.GetFromJsonAsync<T>(url, ApiFixture.Json, Ct))!;

    [Fact]
    public async Task Custom_exercise_names_are_unique_until_archived()
    {
        using var client = api.CreateNewUser();
        var first = await client.PostAsJsonAsync("/v1/exercises", new { name = "Sled Push", muscleGroup = "legs" }, Ct);
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        var exercise = (await first.Content.ReadFromJsonAsync<ExerciseResponse>(ApiFixture.Json, Ct))!;
        Assert.True(exercise.IsCustom);

        var duplicate = new { name = " sled push ", muscleGroup = "legs" };
        Assert.Equal(HttpStatusCode.Conflict, (await client.PostAsJsonAsync("/v1/exercises", duplicate, Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/v1/exercises/{exercise.Id}", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await client.PostAsJsonAsync("/v1/exercises", duplicate, Ct)).StatusCode);
    }

    [Fact]
    public async Task Workout_can_be_created_edited_and_deleted()
    {
        using var client = api.CreateNewUser();
        var bench = await ApiFixture.GetBuiltInExerciseAsync(client);
        var squat = await ApiFixture.GetBuiltInExerciseAsync(client, "Back Squat");

        var created = await client.PostAsJsonAsync("/v1/workouts", Payloads.Workout(squat.Id, bench.Id), Ct);
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var url = created.Headers.Location!.ToString();
        var workout = await GetAsync<WorkoutResponse>(client, url);
        Assert.Equal(["Back Squat", "Bench Press"], workout.Exercises.Select(e => e.Name));
        Assert.Equal(62.5m, workout.Exercises[0].TargetWeightKg);
        Assert.Empty(workout.Exercises[0].LastSets);

        Assert.Equal(HttpStatusCode.NoContent, (await client.PutAsJsonAsync(url, Payloads.Workout(bench.Id), Ct)).StatusCode);
        Assert.Equal(["Bench Press"], (await GetAsync<WorkoutResponse>(client, url)).Exercises.Select(e => e.Name));
        Assert.Equal(1, Assert.Single(await GetAsync<List<WorkoutSummary>>(client, "/v1/workouts")).ExerciseCount);

        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync(url, Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync(url, Ct)).StatusCode);
    }

    [Fact]
    public async Task Saving_a_session_twice_replaces_it()
    {
        using var client = api.CreateNewUser();
        var bench = await ApiFixture.GetBuiltInExerciseAsync(client);
        var url = $"/v1/sessions/{Guid.CreateVersion7()}";

        Assert.Equal(HttpStatusCode.NoContent, (await client.PutAsJsonAsync(url, Payloads.Session(bench.Id, [(8, 60m), (8, 60m)]), Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await client.PutAsJsonAsync(url, Payloads.Session(bench.Id, [(5, 70.5m)]), Ct)).StatusCode);

        var session = await GetAsync<SessionResponse>(client, url);
        Assert.Equal(new PerformedSet(5, 70.5m), Assert.Single(Assert.Single(session.Exercises).Sets));
        Assert.Equal(Payloads.Start.UtcDateTime, session.StartedAt);
        var summary = Assert.Single((await GetAsync<SessionPage>(client, "/v1/sessions")).Items);
        Assert.Equal(352.5m, summary.VolumeKg);
    }

    [Fact]
    public async Task Sessions_are_paged_newest_first()
    {
        using var client = api.CreateNewUser();
        var bench = await ApiFixture.GetBuiltInExerciseAsync(client);
        // Two of them share a start time, which must neither skip nor repeat a session.
        foreach (var day in new[] { 0, 1, 1, 2, 3 })
        {
            var body = Payloads.Session(bench.Id, startedAt: Payloads.Start.AddDays(day));
            (await client.PutAsJsonAsync($"/v1/sessions/{Guid.CreateVersion7()}", body, Ct)).EnsureSuccessStatusCode();
        }

        var seen = new List<SessionSummary>();
        string? cursor = null;
        do
        {
            var page = await GetAsync<SessionPage>(client, $"/v1/sessions?limit=2{(cursor is null ? "" : $"&cursor={cursor}")}");
            seen.AddRange(page.Items);
            cursor = page.NextCursor;
        }
        while (cursor is not null);

        Assert.Equal(5, seen.Select(s => s.Id).Distinct().Count());
        Assert.Equal(5, seen.Count);
        Assert.Equal(seen.OrderByDescending(s => s.StartedAt).Select(s => s.StartedAt), seen.Select(s => s.StartedAt));
    }

    [Fact]
    public async Task Progress_shows_best_lifts_and_last_sets()
    {
        using var client = api.CreateNewUser();
        var bench = await ApiFixture.GetBuiltInExerciseAsync(client);
        var workoutUrl = (await client.PostAsJsonAsync("/v1/workouts", Payloads.Workout(bench.Id), Ct)).Headers.Location!.ToString();
        var workoutId = (await GetAsync<WorkoutResponse>(client, workoutUrl)).Id;

        async Task Log(int day, params (int, decimal)[] sets) =>
            (await client.PutAsJsonAsync($"/v1/sessions/{Guid.CreateVersion7()}",
                Payloads.Session(bench.Id, sets, Payloads.Start.AddDays(day), workoutId), Ct)).EnsureSuccessStatusCode();
        await Log(7, (1, 100m), (10, 80m));
        await Log(0, (10, 60m));

        var progress = await GetAsync<ExerciseProgressResponse>(client, $"/v1/exercises/{bench.Id}/progress");
        Assert.Equal(2, progress.SessionCount);
        Assert.Equal(100m, progress.BestWeightKg);
        Assert.Equal(106.7m, progress.BestEstimatedOneRepMaxKg);
        Assert.Equal([60m, 100m], progress.Points.Select(p => p.TopWeightKg));
        Assert.Equal(900m, progress.Points[1].VolumeKg);

        var workout = await GetAsync<WorkoutResponse>(client, workoutUrl);
        Assert.Equal([new PerformedSet(1, 100m), new PerformedSet(10, 80m)], workout.Exercises[0].LastSets);
        Assert.NotNull(Assert.Single(await GetAsync<List<WorkoutSummary>>(client, "/v1/workouts")).LastPerformedAt);
    }

    [Fact]
    public async Task An_exercise_used_twice_keeps_separate_last_sets()
    {
        using var client = api.CreateNewUser();
        var bench = await ApiFixture.GetBuiltInExerciseAsync(client);
        var workoutUrl = (await client.PostAsJsonAsync("/v1/workouts", Payloads.Workout(bench.Id, bench.Id, bench.Id), Ct)).Headers.Location!.ToString();
        var session = new
        {
            name = "Push day",
            startedAt = Payloads.Start,
            completedAt = Payloads.Start.AddHours(1),
            exercises = new[]
            {
                new { exerciseId = bench.Id, sets = new[] { new { reps = 3, weightKg = 100m } } },
                new { exerciseId = bench.Id, sets = new[] { new { reps = 12, weightKg = 60m } } },
            },
        };
        (await client.PutAsJsonAsync($"/v1/sessions/{Guid.CreateVersion7()}", session, Ct)).EnsureSuccessStatusCode();

        // The third has no counterpart last time, so it starts from the closest one.
        var workout = await GetAsync<WorkoutResponse>(client, workoutUrl);
        Assert.Equal(
            [new PerformedSet(3, 100m), new PerformedSet(12, 60m), new PerformedSet(12, 60m)],
            workout.Exercises.Select(e => Assert.Single(e.LastSets)));
    }

    [Fact]
    public async Task Progress_is_empty_before_the_first_session()
    {
        using var client = api.CreateNewUser();
        var bench = await ApiFixture.GetBuiltInExerciseAsync(client);
        var progress = await GetAsync<ExerciseProgressResponse>(client, $"/v1/exercises/{bench.Id}/progress");
        Assert.Equal(0, progress.SessionCount);
        Assert.Null(progress.BestWeightKg);
        Assert.Empty(progress.Points);
    }

    [Theory]
    [InlineData("""{"name":"","startedAt":"2026-01-01T10:00:00Z","completedAt":"2026-01-01T11:00:00Z","exercises":[{"exerciseId":"$id","sets":[{"reps":5,"weightKg":10}]}]}""")]
    [InlineData("""{"name":"   ","startedAt":"2026-01-01T10:00:00Z","completedAt":"2026-01-01T11:00:00Z","exercises":[{"exerciseId":"$id","sets":[{"reps":5,"weightKg":10}]}]}""")]
    [InlineData("""{"name":"x","startedAt":"2026-01-01T10:00:00Z","completedAt":"2026-01-01T09:00:00Z","exercises":[{"exerciseId":"$id","sets":[{"reps":5,"weightKg":10}]}]}""")]
    [InlineData("""{"name":"x","startedAt":"2026-01-01T10:00:00Z","completedAt":"2026-01-01T11:00:00Z","exercises":[]}""")]
    [InlineData("""{"name":"x","startedAt":"2026-01-01T10:00:00Z","completedAt":"2026-01-01T11:00:00Z","exercises":[null]}""")]
    [InlineData("""{"name":"x","startedAt":"2026-01-01T10:00:00Z","completedAt":"2026-01-01T11:00:00Z","exercises":[{"exerciseId":"$id","sets":[null]}]}""")]
    [InlineData("""{"name":"x","startedAt":"2026-01-01T10:00:00Z","completedAt":"2026-01-01T11:00:00Z","exercises":[{"exerciseId":"$id","sets":[{"reps":0,"weightKg":10}]}]}""")]
    [InlineData("""{"name":"x","startedAt":"2026-01-01T10:00:00Z","completedAt":"2026-01-01T11:00:00Z","exercises":[{"exerciseId":"$id","sets":[{"reps":5,"weightKg":-1}]}]}""")]
    [InlineData("""{"name":"x","startedAt":"2026-01-01T10:00:00Z","completedAt":"2026-01-01T11:00:00Z","exercises":[{"exerciseId":"00000000-0000-0000-0000-000000000000","sets":[{"reps":5,"weightKg":1}]}]}""")]
    [InlineData("""{"name":"x\u0000","startedAt":"2026-01-01T10:00:00Z","completedAt":"2026-01-01T11:00:00Z","exercises":[{"exerciseId":"$id","sets":[{"reps":5,"weightKg":10}]}]}""")]
    [InlineData("""{"name":"x","startedAt":"0001-01-01T00:00:00Z","completedAt":"2026-01-01T11:00:00Z","exercises":[{"exerciseId":"$id","sets":[{"reps":5,"weightKg":10}]}]}""")]
    [InlineData("{ not json")]
    public async Task Invalid_sessions_are_rejected(string body)
    {
        using var client = api.CreateNewUser();
        var bench = await ApiFixture.GetBuiltInExerciseAsync(client);
        using var content = new StringContent(body.Replace("$id", bench.Id.ToString(), StringComparison.Ordinal), Encoding.UTF8, "application/json");
        using var response = await client.PutAsync($"/v1/sessions/{Guid.CreateVersion7()}", content, Ct);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Empty((await GetAsync<SessionPage>(client, "/v1/sessions")).Items);
    }

    [Theory]
    [InlineData("cursor=nonsense")]
    [InlineData("limit=0")]
    [InlineData("limit=1000")]
    public async Task Invalid_paging_is_rejected(string query)
    {
        using var client = api.CreateNewUser();
        Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync($"/v1/sessions?{query}", Ct)).StatusCode);
    }

    [Fact]
    public async Task Deleting_the_account_removes_all_training_data()
    {
        using var client = api.CreateNewUser();
        var created = await client.PostAsJsonAsync("/v1/exercises", new { name = "My Lift", muscleGroup = "arms" }, Ct);
        var exercise = (await created.Content.ReadFromJsonAsync<ExerciseResponse>(ApiFixture.Json, Ct))!;
        (await client.PostAsJsonAsync("/v1/workouts", Payloads.Workout(exercise.Id), Ct)).EnsureSuccessStatusCode();
        (await client.PutAsJsonAsync($"/v1/sessions/{Guid.CreateVersion7()}", Payloads.Session(exercise.Id), Ct)).EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync("/v1/me", Ct)).StatusCode);

        Assert.Empty(await GetAsync<List<WorkoutSummary>>(client, "/v1/workouts"));
        Assert.Empty((await GetAsync<SessionPage>(client, "/v1/sessions")).Items);
        Assert.DoesNotContain(await GetAsync<List<ExerciseResponse>>(client, "/v1/exercises"), e => e.IsCustom);
    }
}
