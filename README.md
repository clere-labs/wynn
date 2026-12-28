# Clere – Jasmine Dragon [LEAF] guild raids

[Public dashboard](https://wynn.clere.org/) · [Download Clere](https://github.com/clere-labs/wynn/releases/latest) · [Reporting roster](backend/src/roster.js)

Anyone can view the guild's totals, raid activity, player rankings and individual histories. Only ten verified Minecraft accounts can submit completions. Everyone named in a recognized announcement gets credit, including players without the mod.

## Install and start

1. Use Minecraft **1.21.11**, Fabric Loader **0.18.1+**, Fabric API and Java **21+**.
2. Replace any older Clere JAR in your instance's `mods` folder with `clere-0.4.0+1.21.11.jar`.
3. Launch Minecraft and join Wynncraft. Reporting starts automatically for the [ten listed accounts](backend/src/roster.js) on a fresh install. If an older config disabled it, run `/clere on`.

Use `/clere off` to stop reporting and `/clere on` to resume. These commands save your setting in `config/clere.properties`. No reporter token or dashboard login is required. Old reporter keys no longer work.

## Who gets credit?

```mermaid
flowchart LR
    A["Four recruiters finish a guild raid"] --> B["souwuk sees the announcement"]
    B --> C["Clere verifies souwuk and sends the party"]
    C --> D["One guild raid"]
    C --> E["One completion for each recruiter"]
    F["Another reporter sees it"] --> G["Duplicate ignored"]
    C --> G
```

**Alliance raids** count once. If one LEAF member runs with three ANO members and the announcement shows only the LEAF name, Clere credits that one player. The stored `party_size` counts displayed members. Clere cannot infer the full party from that notice.

The observer only gets credit if they were also in the party. **Player names, raid types, times and rewards become public.** Normal chat stays on the client.

## How the pieces connect

```mermaid
flowchart TB
    Game["Wynncraft game notice"] --> Mod["Fabric client"]
    Mod -->|Structured report| W["Worker · wynn.clere.org"]
    W <-->|Account verification| M["Mojang session service"]
    W <-->|env.DB| D[("Cloudflare D1")]
    W -->|Stats and player history| Web["Public dashboard"]
    W -->|Optional webhook| Discord["Discord channel"]
    Cron["Every five minutes"] -->|Retries and expiry cleanup| W
```

[Fabric](mod/src/main/resources/fabric.mod.json) starts [ClereClient](mod/src/main/java/org/clere/raid/ClereClient.java). [Announcement.read](mod/src/main/java/org/clere/raid/Announcement.java) looks for guild XP or seasonal rating and resolves one to four distinct names. Unfamiliar announcements or unresolved aliases can prevent a report.

```mermaid
sequenceDiagram
    participant C as Clere mod
    participant W as Worker
    participant M as Mojang
    participant D as D1
    opt First report or expired session
        C->>W: POST /api/auth/start with UUID and name
        W->>W: Check fixed UUID roster
        W-->>C: One-time challenge
        C->>M: Prove current Minecraft session
        C->>W: POST /api/auth/verify
        W->>M: Check joined profile
        W->>W: Match UUID and username
        W-->>C: One-hour reporting session
    end
    C->>W: POST /api/raids with all participants
    W->>W: Check session, roster, fields and rate limit
    W->>D: Store only new raids and player links
    W-->>C: Accepted or duplicate
```

The Minecraft access token goes only to Mojang through the game's session service. The [Worker](backend/src/index.js) stores hashed session tokens. The [admin page](https://wynn.clere.org/admin) requires the administrator key and shows the reporting roster and Discord status. Changing the roster requires a Worker update and a new mod build.

### Duplicate reports and trust

- The client skips matching successes for 60 seconds and retries a network failure once with the same report ID.
- The Worker checks report IDs and compares raid type, normalized names, party size and rewards within 90 seconds. Identical completions in that window can merge.
- A reporter can submit up to 12 validly formatted reports per minute. Minecraft authentication verifies the account. It cannot prove the raid happened.

## How the tables connect

```mermaid
erDiagram
    reporters ||--o| minecraft_sessions : authenticates
    reporters ||--o{ raids : submits
    reporters ||--o{ rate_limits : uses
    raids ||--o{ raid_players : includes
    members ||--o{ raid_players : completes
```

[Base schema](backend/migrations/0001_init.sql) · [Minecraft authentication migration](backend/migrations/0002_minecraft.sql)

The Worker creates member rows directly from accepted raid parties. The original consent column is unused. One-time challenges expire after 60 seconds. Historical reporter records remain for existing foreign keys.

## Dashboard

```mermaid
flowchart LR
    Home["Guild homepage"] --> Stats["GET /api/stats"]
    Stats --> A["Raid activity and rewards"]
    Stats --> B["Top raiders and raid types"]
    Stats --> C["Recent completions"]
    B -->|Select a player| Detail["GET /api/players/username"]
    Detail --> History["Player totals and recent raids"]
    Admin["Admin page"] --> Roster["GET /api/admin/reporters"]
```

The [dashboard](backend/src/dashboard.js) defaults to all time. Select 7 or 30 days for a rolling window. Graphs use UTC dates and server receipt times. The [Cloudflare configuration](backend/cloudflare.config.ts) sets `STATS_PUBLIC=true` and binds the production D1 database.

## Discord delivery

In Cloudflare, open **Workers & Pages → clere-wynn → Settings → Variables and Secrets**. Save the channel webhook as the Worker secret `DISCORD_WEBHOOK_URL` and deploy. The Worker suppresses mentions and includes the recorded party.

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
| [Fabric build](mod/build-offline.ps1) | `./mod/build-offline.ps1` in PowerShell | Runs ten parser checks and packages `dist/clere-0.4.0+1.21.11.jar` |
| [Worker tests](backend/test/worker.test.mjs) | `npm --prefix backend test` with Node 24+ | Uses synthetic reports and a [local SQLite adapter](backend/test/d1-local.mjs) without touching production |

The offline build needs JDK 21+ with `javac` and `jar` on PATH. Launch the Modrinth Fabric instance with Fabric API once to populate its caches. The script defaults to the Fabric 1.21.11 profile with Loader 0.19.2. Adjust the profile and loader arguments for other installations.

The production Worker and D1 database are both named `clere-wynn`. The schema has already been applied. Preserve the existing database and secrets on redeploy and avoid rerunning credential setup.
