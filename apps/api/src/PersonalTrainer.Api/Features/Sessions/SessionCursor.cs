using System.Globalization;

namespace PersonalTrainer.Api.Features.Sessions;

/// <summary>Position in the newest-first session list.</summary>
public readonly record struct SessionCursor(DateTime StartedAt, Guid Id)
{
    public override string ToString() => string.Create(CultureInfo.InvariantCulture, $"{StartedAt.Ticks}_{Id:N}");

    public static bool TryParse(string value, out SessionCursor cursor)
    {
        cursor = default;
        var parts = value.Split('_');
        if (parts.Length != 2
            || !long.TryParse(parts[0], NumberStyles.None, CultureInfo.InvariantCulture, out var ticks)
            || ticks > DateTime.MaxValue.Ticks
            || !Guid.TryParseExact(parts[1], "N", out var id))
        {
            return false;
        }

        cursor = new SessionCursor(new DateTime(ticks, DateTimeKind.Utc), id);
        return true;
    }
}
