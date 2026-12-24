using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;

namespace PersonalTrainer.Api.Infrastructure;

public static class AuthenticationSetup
{
    private const string Section = "Authentication:Schemes:Bearer";

    /// <summary>
    /// Settings come from Authentication:Schemes:Bearer, which `dotnet user-jwts` also writes to in development.
    /// </summary>
    public static void AddTokenAuthentication(this WebApplicationBuilder builder)
    {
        var bearer = builder.Configuration.GetSection(Section);
        if (!builder.Environment.IsDevelopment()
            && (string.IsNullOrWhiteSpace(bearer["Authority"])
                || bearer.GetSection("ValidAudiences").Get<string[]>() is not { Length: > 0 }))
        {
            throw new InvalidOperationException($"{Section}:Authority and {Section}:ValidAudiences are required.");
        }

        builder.Services.AddAuthentication().AddJwtBearer();
        builder.Services.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, options =>
        {
            options.MapInboundClaims = false;
            // The configuration binder turns these off when a list is empty. Never accept that.
            options.TokenValidationParameters.ValidateIssuer = true;
            options.TokenValidationParameters.ValidateAudience = true;
        });

        // Every endpoint needs a token unless it explicitly opts out.
        builder.Services.AddAuthorizationBuilder().SetFallbackPolicy(
            new AuthorizationPolicyBuilder().RequireAuthenticatedUser().RequireClaim("sub").Build());
    }
}
