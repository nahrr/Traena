using System.Collections;
using System.ComponentModel.DataAnnotations;

namespace PersonalTrainer.Api.Infrastructure;

/// <summary>Rejects lists such as <c>[null]</c>, which neither the serializer nor nested validation catches.</summary>
[AttributeUsage(AttributeTargets.Property)]
public sealed class NoNullItemsAttribute() : ValidationAttribute("{0} cannot contain null items.")
{
    public override bool IsValid(object? value) => value is not IEnumerable items || items.Cast<object?>().All(item => item is not null);
}
