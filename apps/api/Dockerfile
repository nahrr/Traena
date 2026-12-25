FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /source
COPY global.json Directory.Build.props ./
COPY src/Traena.Api/Traena.Api.csproj src/Traena.Api/packages.lock.json src/Traena.Api/
RUN dotnet restore src/Traena.Api --locked-mode
COPY src src
RUN dotnet publish src/Traena.Api -c Release --no-restore -o /app

# No shell or package manager, and it runs as a non-root user on port 8080.
FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble-chiseled
WORKDIR /app
COPY --from=build /app .
USER $APP_UID
ENTRYPOINT ["dotnet", "Traena.Api.dll"]
