# Clere – Wynncraft guild raid tracker

Clere records guild raids from announcements you see while playing Wynncraft. The **Fabric mod** reports completions, the **Cloudflare Worker** decides what to store, and the **dashboard** reads the results. No public Wynncraft profile or Wynncraft API key is required.

[Install](#install-and-start) · [Follow a raid](#follow-one-raid) · [Database](#how-the-tables-connect) · [Discord](#discord-delivery) · [Build and test](#build-and-test)

## System map

```mermaid
flowchart TB
    Game["Wynncraft server"] -->|Guild completion notice| Mod["Fabric mod on a reporter's PC"]
    Mod -->|Filtered raid report| W["Cloudflare Worker · wynn.clere.org"]
    Admin["Admin page"] -->|Manage tokens and consent| W
    W <-->|Read and write via env.DB| DB[("Cloudflare D1")]
    W -->|Guild and player statistics| Web["Dashboard"]
    W -->|Optional webhook| Discord["Discord channel"]
    Cron["Every 5 minutes"] -->|Retry delivery and clean up rate limits| W
```

The [Worker](backend/src/index.js) serves both the [web interface](backend/src/dashboard.js) and its API. Only the Worker connects to D1. The [Cloudflare configuration](backend/cloudflare.config.ts) binds the domain, database, secrets and schedule to that Worker.

## Follow one raid

[Fabric](mod/src/main/resources/fabric.mod.json) starts [ClereClient](mod/src/main/java/org/clere/raid/ClereClient.java). It watches non-overlay game notices on Wynncraft and passes likely completions to [Announcement.read](mod/src/main/java/org/clere/raid/Announcement.java). The parser requires guild XP or seasonal rating.

```mermaid
sequenceDiagram
    participant M as Fabric mod
    participant W as Worker
    participant D as D1
    M->>M: Parse party, raid and rewards locally
    M->>W: GET /api/reporters/config with reporter token
    W->>D: Check token and look up consenting members
    W-->>M: approved_players
    M->>M: Keep approved names and full party size
    M->>W: POST /api/raids with reporter token
    W->>D: Authenticate reporter again
    W->>W: Validate fields
    W->>D: Check rate limit and current consent
    alt A submitted name lost consent
        W-->>M: 403 · report rejected
    else Checks pass
        W->>D: Insert only if new
        alt Already recorded
            W-->>M: 200 · duplicate
        else New completion
            D-->>W: Saved raid and named participation
            W-->>M: 201 · accepted
            W->>W: Handle Discord delivery in background
        end
    end
```

**Example** — In the [parser test](mod/tools/AnnouncementTest.java), four players finish The Nameless Anomaly. Suppose only Alpha_1 and Beta_2 opted in.

```mermaid
flowchart LR
    A["4 players · 2 opted in"] --> B["party_size = 4"]
    A --> C["players = Alpha_1, Beta_2"]
    B --> D["Guild totals<br/>1 raid · 4 participations<br/>2,500,000 XP · 12,000 emeralds<br/>4 aspects · 10 rating"]
    C --> E["Player statistics<br/>Alpha_1 +1 raid<br/>Beta_2 +1 raid"]
```

Raw chat and the other two names stay on the client. A reporter can observe a raid without being in the party.

### What if two people report it?

- **Same client** — After a successful response, the mod skips matching completions for 60 seconds. It retries a POST once on an I/O error using the same `report_id`.
- **Any client** — D1 enforces unique report IDs. The Worker also compares raid type, sorted approved names, party size and rewards across reporters within 90 seconds of receipt. Identical raids in that window can merge.
- **Trust** — The Worker allows 12 validly formatted reports per reporter per minute. A token identifies a reporter but cannot prove a raid happened. Issue tokens only to trusted players.

## How the tables connect

The [D1 schema](backend/migrations/0001_init.sql) separates **who sent a report** (`reporters`) from **who took part by name** (`members`). Each branch marked with a crow's foot can have zero or more rows.

```mermaid
erDiagram
    reporters ||--o{ raids : submits
    reporters ||--o{ rate_limits : uses
    raids ||--o{ raid_players : includes
    members ||--o{ raid_players : participates
    reporters {
        TEXT id PK
        TEXT token_hash UK
        INTEGER revoked_at
    }
    rate_limits {
        TEXT reporter_id PK, FK
        INTEGER minute PK
        INTEGER count
    }
    raids {
        TEXT id PK
        TEXT report_id UK
        TEXT reporter_id FK
        TEXT fingerprint
        INTEGER received_at
        INTEGER party_size
        TEXT webhook_state
    }
    raid_players {
        TEXT raid_id PK, FK
        TEXT name_key PK, FK
    }
    members {
        TEXT name_key PK
        TEXT username
        INTEGER consent
    }
```

Selected columns shown. **Removing consent** deletes the member and their `raid_players` rows. Guild totals remain intact. Re-adding the member does not restore those links. Existing Discord posts remain visible.

### Which page calls which API?

```mermaid
flowchart LR
    Home["Dashboard /"] --> Stats["GET /api/stats"]
    Player["/player/username"] --> Stats
    Player --> Detail["GET /api/players/username"]
    Stats --> Totals["raids · totals, rewards and activity"]
    Stats --> Names["raid_players + members + raids"]
    Detail --> Names
    Admin["/admin"] --> Tokens["/api/admin/reporters"]
    Admin --> Consent["/api/admin/members"]
    Tokens --> R["reporters"]
    Consent --> M["members and participation links"]
```

All pages first fetch `/api/config` for the guild label, visibility and webhook status. Statistics use the Worker's receipt time and support **7 days**, **30 days** or **all time**.

| Access | What it unlocks |
| --- | --- |
| Viewer key | Guild dashboard and opted-in player histories |
| Admin key | Viewer access, reporter creation and revocation, member consent |
| Reporter token | Approved names and raid submission |

`STATS_PUBLIC` defaults to `false`. Setting it to `true` exposes both aggregate and opted-in named statistics without a viewer key. `GUILD_LABEL` defaults to `Guild`.

## Install and start

1. **Administrator** — Open [the admin page](https://wynn.clere.org/admin) with the admin key from the private `access-keys.json`. Add consenting Minecraft usernames. Create a separate token for each trusted reporter and copy it when displayed. D1 stores only its hash.
2. **Reporter** — Use Minecraft **1.21.11**, Fabric Loader **0.18.1+**, Fabric API and Java **21+**. Place `clere-0.3.1+1.21.11.jar` in the instance's `mods` folder. The existing Modrinth profile is under `%APPDATA%\ModrinthApp\profiles\Fabric 1.21.11`.
3. Put the private `clere.properties` in the instance's `config` folder. If missing, the mod creates a disabled file on first launch. Set `enabled=true` and paste your token into `reporter_token`. Keep `notifications=true` for local confirmation.
4. Join Wynncraft and play normally. The mod reports in the background without automating gameplay or keeping an account online. Give trusted viewers only the viewer key for [the dashboard](https://wynn.clere.org/).

Keep keys, reporter configs and webhook URLs out of source control, screenshots and public channels.

**Live testing** — A live completion remains unverified. Unfamiliar formats or unresolved aliases can prevent parsing. A full client queue or network failure can lose a report.

## Discord delivery

In Cloudflare, open **Workers & Pages → clere-wynn → Settings → Variables and Secrets**. Save the channel webhook as the Worker secret `DISCORD_WEBHOOK_URL` and deploy. The Worker suppresses mentions and checks consent again before sending.

```mermaid
flowchart TD
    A["New raid stored · pending"] --> B{"Valid webhook?"}
    B -->|No| C["not_configured · no backfill"]
    B -->|Yes| D["sending"]
    D -->|Success| E["sent"]
    D -->|Error| F["failed"]
    F --> G{"Fewer than 3 attempts?"}
    G -->|Yes| H["Scheduled retry every 5 minutes"]
    H --> D
    G -->|No| I["Stop retrying"]
```

The scheduled job checks up to 12 eligible rows per run, including pending or interrupted sends older than three minutes. Delivery failures leave the raid available on the dashboard.

## Build and test

| Component | From the repository root | What it checks |
| --- | --- | --- |
| [Fabric build](mod/build-offline.ps1) | `./mod/build-offline.ps1` in PowerShell | Runs nine parser checks and packages `dist/clere-0.3.1+1.21.11.jar` |
| [Worker tests](backend/test/worker.test.mjs) | `npm --prefix backend test` with Node 24+ | Uses synthetic reports and a [local SQLite adapter](backend/test/d1-local.mjs) without touching production |

The offline build needs JDK 21+ with `javac` and `jar` on PATH. Launch the Modrinth Fabric instance with Fabric API once to populate its caches. Adjust the script's profile and loader arguments for other installations.

The production Worker and D1 database are both named `clere-wynn`. The schema has already been applied. Preserve the existing database and secrets on redeploy and avoid rerunning credential setup.
