# Clere – Wynncraft guild raid tracker

Clere 0.3.1 is a client-only Fabric mod for Minecraft **1.21.11** with a Cloudflare Worker and D1 database. It reads Wynncraft guild raid completion server announcements while you are playing, reports structured raid data to the backend, and displays raid activity and consenting members' statistics. It does not require a public Wynncraft profile or API access.

## Install and start

1. Use Minecraft 1.21.11 with Fabric Loader 0.18.1 or later, Fabric API and Java 21 or later.
2. Copy `clere-0.3.1+1.21.11.jar` into the instance's `mods` directory. For the existing Modrinth profile, this is `%APPDATA%\ModrinthApp\profiles\Fabric 1.21.11\mods`.
3. Copy the private `clere.properties` provided separately into that instance's `config` directory. Never distribute this file or share the reporter token publicly. The mod creates a disabled config automatically if none exists.
4. Visit https://wynn.clere.org/admin and unlock using the administrator key from the separately stored private access-keys.json file.
5. Add the Minecraft usernames of guild members who have agreed to named statistics, and generate one reporter credential for each trusted player who will run Clere. Keep each credential private. Share only the viewer key with trusted guild members to view the private dashboard at https://wynn.clere.org/.
6. Join Wynncraft and play normally. Clere will report a matching guild raid announcement in the background and display a local success/error notice. It does not send normal chat, automate gameplay, or keep an account online. Use the mod only while playing normally.

The dashboard initially contains no raids; no synthetic test data has been inserted in production.

## Discord notifications

In your Cloudflare dashboard, open **Workers & Pages > clere-wynn > Settings > Variables and Secrets**. Add a **Secret** named `DISCORD_WEBHOOK_URL` with your Discord channel's webhook URL. Save/deploy the change. Only new accepted raids are queued for Discord once this is configured; previous raids are not backfilled. Never put the webhook URL in the mod or share it with reporters. The Worker suppresses mentions, retries failed sends and deduplicates reports.

## Backend

The deployed Worker is named `clere-wynn`. Its custom domain is `wynn.clere.org`, its D1 database is named `clere-wynn`, and its scheduled retry trigger runs every five minutes. The default label is "Guild". To change it, edit its `GUILD_LABEL` variable in Cloudflare, or change the source configuration before a future deployment.

The dashboard reports 7-day, 30-day and all-time totals, reward totals, raid frequency, recent activity and per-player statistics for approved members. The admin page manages reporter credentials and consent. Private statistics are the default; `STATS_PUBLIC` can be set to `true` by the administrator if public aggregate and opt-in named statistics are desired. Do not expose access keys in source, screenshots, public Discord channels or a distributed config.

The Worker accepts only authenticated reporters, validates and bounds incoming data, applies rate limits, checks consent again on the server, stores hashes rather than plaintext reporter tokens and deduplicates similar events within 90 seconds. It does not receive raw chat. Members who have not opted in contribute only to anonymous party-size and aggregate totals. Removing consent removes named participation from the dashboard; it cannot retroactively remove notifications already posted in Discord.

**Trust limitation:** the server can authenticate a reporter credential, but there is no cryptographic proof that a report represents an actual Wynncraft raid. Only issue credentials to trusted players. The 90-second duplicate window may merge genuinely distinct identical raids. A real live Wynncraft completion has not yet been tested; unfamiliar announcement formats or unresolved nicknames may be rejected. Report failures do not block Minecraft, but failed network requests may lose a completion.

## Build and test from source

- `mod/`: original Fabric Java client. On this workstation, the offline PowerShell build uses installed Modrinth dependency caches. Start the 1.21.11 Fabric instance with Fabric API at least once to populate the caches. With Java 21+ and `javac`, `jar` on PATH, run `./mod/build-offline.ps1`. It produces `dist/clere-0.3.1+1.21.11.jar` and runs nine parser assertions. Adjust its profile/loader arguments for a different installed instance.
- `backend/`: Cloudflare Worker, dashboard, SQL migration and local tests. From that folder run `npm test` with Node 24 or later. The tests use a local SQLite adapter and synthetic data; they do not modify production.
- `backend/cloudflare.config.ts`: production configuration reference. The production D1 schema has already been applied. For future deployments, preserve existing database and secrets and do not rerun a credential bootstrap unintentionally.

The source and JAR contain no access keys or webhook credentials. The private config and key file are deliberately separate.
