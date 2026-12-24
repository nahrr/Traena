using System.Runtime.CompilerServices;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.OpenApi;

namespace PersonalTrainer.Api.Tests;

public sealed class OpenApiTests(ApiFixture api)
{
    /// <summary>
    /// The mobile app's types are generated from apps/api/openapi.json, so it must match the code.
    /// Set UPDATE_OPENAPI=1 to rewrite the file.
    /// </summary>
    [Fact]
    public async Task Committed_document_is_up_to_date()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var scope = api.Services.CreateAsyncScope();
        var provider = scope.ServiceProvider.GetRequiredKeyedService<IOpenApiDocumentProvider>("v1");
        var document = await provider.GetOpenApiDocumentAsync(ct);
        document.Servers?.Clear();
        var actual = (await document.SerializeAsJsonAsync(OpenApiSpecVersion.OpenApi3_1, ct)).ReplaceLineEndings("\n") + "\n";

        var path = Path.Combine(Path.GetDirectoryName(ThisFile())!, "../../openapi.json");
        if (Environment.GetEnvironmentVariable("UPDATE_OPENAPI") == "1")
        {
            await File.WriteAllTextAsync(path, actual, ct);
        }

        Assert.Equal(await File.ReadAllTextAsync(path, ct), actual);
    }

    private static string ThisFile([CallerFilePath] string path = "") => path;
}
