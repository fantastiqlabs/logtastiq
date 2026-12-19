<p align="center">
  <img src="https://raw.githubusercontent.com/fantastiqlabs/.github/main/profile/assets/fantastiq-labs-mark.svg" alt="Fantastiq Labs" width="520">
</p>

# Logtastiq

**Turn Warcraft Logs into clear next steps.**

Logtastiq is a self-hosted Warcraft Logs Forever and Fresh report reader. Forever is the default for the site, uploads and unqualified report links. Use an explicit Fresh link for older raids. It loads public report data through the matching Warcraft Logs GraphQL endpoint; Warcraft Logs credentials remain in FastAPI and are never sent to the browser.

## Find stats and practice a fight

Modern separates **Entire raid** from **Selected pull**. On desktop, use the sidebar to keep the pull in view while switching tools. Below 1,000 pixels use the **View** menu. Start at **Recap**, open **Survival** for deaths and wipe progression, or select a pull under **Bosses**. **Stats** lists player rankings. **My Performance** offers coaching. **Learn** covers mechanics and preparation. **Team** groups assignments, buff coverage and boss debuffs. **Compare** shows raid benchmarks.

![Modern report views on a sample raid](docs/assets/views.png)

Open **Replay**, choose a player and press **Play**. Use the slider, jump to an event or phase, or select a three-second damage peak. Select an enemy to isolate target damage. Mana and position changes reflect individual cast samples. Missing data cannot establish movement, resource use or fault.

Use **Reference** for a same-boss guild kill from this report or another public report code. Ranked comparisons sample up to three reports before matching by encounter, difficulty, class, inferred role, available spec and duration within 25%. Guild selections stay separate. Uploads have fewer streams and assume standard Forever difficulty for ranked comparisons.

In **Fight map**, check the focused player's position count and covered seconds. The distance award (planned for v3.3.0) requires two or more players, complete cast and death streams, and verified segments covering at least 90% of each player's pull. Unreliable means the evidence is insufficient. A skipped award says nothing about how much anyone moved.

![Replay distance coverage when no positions have a verified scale](docs/assets/replay-distance.png)

![Replay timing and damage windows](docs/assets/practice.png)

In **Team → Boss debuffs**, hover or select an underlined spell. Warcraft Logs provides the spell ID and observed timing. The server fetches current English spell text from [Warcraft DB Forever](https://forever.warcraftdb.com/tool/tooltip), using the numeric ID alone. The result shows its source and check time. A missing or mismatched entry stays unavailable. Current descriptions may differ from the historical version during the raid.

## Plan your next raid

Select a pull and open **My Performance** above Class review. Choose a player and check the suggested class, build and role. Uploads infer classes from observed spells. Use the selectors to correct them. Gear checks flag explicit empty fields only.

**Compare ranked consumables** looks for Forever kills with the same encounter, class and role within 25% of the pull duration. Selecting a build narrows the sample. Each source links to its original fight. The sample can be empty. Tank comparisons are unavailable.

Set planned pulls, choose a potion and adjust quantities before copying your list. The starting estimate allows one of each item per pull. Replace food and weapon buff categories with your preferred items. Set a quantity to zero to omit it. Changes stay in the current view.

![My Performance with an example Shadow protection shopping list](docs/assets/coaching.png)

## Read a raid recap

Open a report or upload a log. **Raid recap** groups the selected boss pulls by killing ability. Pick a player for a personal summary. Expand a priority to see matching deaths, select a timestamp to review its pull, or choose **Assignments** to open that pull’s planner. Wipe calls and assigned duties can change the interpretation.

**Survival MVP** counts kills without a recorded death. **Most improved survival** compares time to first death between the first and last selected wipes on the same boss and difficulty, capped at the shorter pull. Both use all abilities. Choose **Kills** to exclude wipes or **Show Hall of Shame** to review the full roster on the selected pulls.

**Share recap** previews text for Discord with names off by default. Copying never posts. Filtered links open the original report where player names are visible. Uploads have no share link. Their last recorded hits are estimates.

![Raid recap with example survival awards and pull shortcuts](docs/assets/recap.png)

## Choose a layout

Use **Layout** beside the color theme in the header. **Modern** opens by default. Pick **Classic** to keep the previous layout. Your browser remembers layout, theme and text size separately.

Select a raid in the Learning Center to prepare without a log. In a report, use the view picker to switch between tools or select a pull under **Boss progression** to review it.

![Modern home](docs/assets/modern.png)

![Report shortcuts on an example raid](docs/assets/modern-report.png)

## Plan raid assignments

Open **Class review → Raid planner** on a pull. Set a primary, optional backup, phase label and time window in seconds. Use a separate assignment for each rotation turn or handoff. For interrupts enter the enemy spell, and for dispels enter the removed effect. Select **Between pulls** for a compact checklist.

Enter eligible recipients separated by semicolons. Use a vertical bar between equivalent buff names. An aura can come from another provider, and the log cannot reliably establish party membership or totem range. Choose a tank and **Damage & healing** to compare three-second totals with defensive events.

Saved assignments include names and stay in this browser by game version, encounter and difficulty. Upload plans use a separate local scope. Use **Remove** to clear an assignment. Ready checks reset when the view closes.

![Raid planner and timeline](docs/assets/planner.png)

## Compare attempts and raid nights

Open **Raid survival → Progression**. Choose a boss and select a pull to compare with a kill or another wipe. The orange mark shows the first recorded death. Move **Elapsed** to review both pulls at the same point. Health is measured at the end of the pull. The best wipe uses the lowest remaining health, falling back to the longest attempt when health is unavailable.

Use **Wipe call** to exclude later deaths for that attempt. When available, phase markers let you compare the same phase occurrence. Each killing ability counts once per player per completed attempt they attended.

For Warcraft Logs, enter another report code from the same game version and click **Compare nights**. Opt in to matching unique names and classes after verifying the roster. Role labels are report-wide. Uploads use observed roster and death data.

![Progression dashboard](docs/assets/progression.png)

## Compare similar raids and top speed kills

Choose a Warcraft Logs kill and open **Comparable raid logs**. **Similar raids** looks for kills up to 10% shorter with at least 80% class overlap. It prioritizes matching class counts, then times near a 5% improvement. Change **Matching** for a tighter or broader search. **Top speed kills** shows the quickest available groups of the same roster size. Both show the time difference and class overlap.

Open **Class review → Rotation Inspector → Reference** to inspect a matched raid or top-ranked players. Matches depend on public rankings. Class counts alone cannot tell you each player’s assignment. Wipes use other attempts from the report.

![Choosing raid comparisons](docs/assets/peers.png)

## Inspect your rotation

Choose **Class review → Rotation Inspector**, select a player and expand the cast timeline. Enter an ability cooldown in seconds to try a single-charge scenario. Select **Other ability** to check a spell with no recorded casts. Adjust the time window to allow for planned holds.

**Compare ranked kills** shows openers and median casts per minute from up to three public kills. Compare assignments, fight length and specialization before changing your rotation. Ranked comparisons use the report’s game version, encounter, difficulty, class and size. Forever uploads match Onyxia (up to 40 players), Barrow Deeps (10) and Hyjal Summit (20).

![Example cast timeline and cooldown scenario](docs/assets/rotation.png)

## Review class assignments

Select a fight and expand **Class review**. Compare casts per minute across attempts, then choose **Assignments**, an effect, a provider and a target. Set the time window to the relevant phase. Expand a player row to inspect events. **Buff Police** shows aura evidence per recipient. Missing events, dispels and immunity can leave gaps. Uploads infer Warlocks from spells and leave other classes unknown.

![Example curse assignment review](docs/assets/class-review.png)

## Prepare for a pull

Open **What’s new** in the header for short release notes. The home page **Learning Center** lets you choose an encounter and role before you have a log. In a selected pull, open **Learning Center · Roles & consumables** and select your player, role, build and game version.

Use the **Raid** filter to browse 13 Hyjal Summit encounters, 9 Barrow Deeps encounters and Onyxia. The new review prompts use observed damage from one public speed kill each for Onyxia and seven Barrow Deeps encounters. Sonya Darkhallow and Umbrinoth have general review prompts until a ranked kill is available. In a Forever loadout, expand **What fast Forever groups used** for individual source links and item counts from the top five public 20-player speed kills each of Bandalar, Kathris and The Wild King on December 15, 2026. Each kill counts at most once per item. Player counts deduplicate actors within a kill. The snapshot uses exact cast names for potions and pull-start auras for elixirs. Some effects have generic names and may be missing. The same player may appear in several fights.

![Barrow Deeps learning and raid consumables](docs/assets/raids.png)

See the [Forever raid overview](https://www.icy-veins.com/wow-forever/hyjal-summit-overview), [buff stacking guide](https://www.wowhead.com/forever/news/how-consumables-stack-in-wow-forever-384115) and the consumable references for [casters](https://www.icy-veins.com/wow-forever/arcane-mage-ranged-dps-pve-consumables-consumables), [physical DPS](https://www.icy-veins.com/wow-forever/combat-rogue-melee-dps-pve-consumables-consumables), [tanks](https://www.icy-veins.com/wow-forever/protection-warrior-tank-pve-consumables-consumables) and [healers](https://www.icy-veins.com/wow-forever/discipline-priest-healer-pve-consumables-consumables).

Potion and elixir choices are examples for the selected build. The app suggests a protection potion if a single supported school accounts for at least 2,000 damage and a quarter of your recorded incoming damage. These are review thresholds. Mixed and unknown schools count toward the total only. Check the encounter plan before spending your potion cooldown.

![Learning Center with a player’s damage schools](docs/assets/learning.png)

## Review raid survival

Select **Deaths by ability** under **Raid survival** above Boss progression to filter the entire report by killing ability. The count separates deaths from unique players, so a player dying twice counts once toward the player total. Choose **All abilities** to reset. Uploaded logs include deaths between encounters and use the last recorded hit within 2.5 seconds as an estimate.

Choose **Sort deaths** for ability A–Z, Z–A or chronological order across the raid. **Replay 10s** shows damage and healing before a death. Select **Survival & wipes** to compare boss pulls or **Hall of Shame** for optional guild rankings. The collapse filter hides deaths after three distinct players die within ten seconds on a recorded wipe. This estimate cannot identify a wipe call.

![Survival and death replay](docs/assets/survival.png)

![Optional guild rankings](docs/assets/hall.png)

## Review mechanics

Open **Mechanics review** on a selected pull to inspect tracked ground effects, all incoming damage, or enemy casts and interrupt outcomes. The watchlist is encounter-specific. A completed cast may have been intentional or impossible to interrupt.

![Mechanics review](docs/assets/mechanics.png)

## Deploy on Unraid

Unraid can run the prebuilt app images from GitHub Container Registry (GHCR); it does not need WSL or a local build toolchain. The repository workflow builds and publishes separate `linux/amd64` backend and frontend images to:

- `ghcr.io/fantastiqlabs/logtastiq-backend`
- `ghcr.io/fantastiqlabs/logtastiq-frontend`

Pushes to `main` publish the `latest` tag and a commit-specific `sha-...` tag. Version tags such as `v1.2.0` publish matching image tags. Pull requests build both images without publishing them.

1. After the first workflow run, open each image package under the Fantastiq Labs organization's **Packages** tab. In **Package settings**, change visibility to **Public** if you want Unraid to pull without registry credentials. GHCR packages default to private. Making a package public is a permanent visibility change on GitHub. If you prefer private packages, keep them private and sign in to GHCR on Unraid with a GitHub personal access token (classic) that has `read:packages` permission.
2. Install the community **Compose Manager Plus** plugin from the Unraid Apps tab, after checking that it supports your Unraid version. Clone this repository on Unraid, for example under `/mnt/user/appdata/logtastiq`, and add `docker-compose.unraid.yml` as a stack. GitHub builds and publishes the images; Unraid pulls them. This keeps GitHub out of your home network and avoids installing a GitHub runner or SSH deploy credential on Unraid.
3. Copy `.env.unraid.example` to `.env` in that directory and enter `WCL_CLIENT_ID` and `WCL_CLIENT_SECRET` from your Warcraft Logs V2 API client. Keep this file private; credentials are passed only to the backend container.
4. From the directory containing the files, run:

   ```sh
   docker compose -f docker-compose.unraid.yml pull
   docker compose -f docker-compose.unraid.yml up -d
   ```

5. Open `http://UNRAID_ADDRESS:8080`. Set `LOGTASTIQ_PORT` in `.env` to use a different host port. SQLite data is stored under `/mnt/user/appdata/logtastiq/data` by default and remains across container updates; override `LOGTASTIQ_DATA_PATH` if you choose a different path.

To enable automatic updates, configure a scheduled image pull/update for this stack in Compose Manager Plus. It will pull the latest main images and recreate the containers on its schedule, causing a short restart. For a reproducible deployment, set both image variables in `.env` to the same `sha-<full Git SHA>` tag or release tag instead of `latest`. To roll back, restore the previous SHA image tags and redeploy. Back up the appdata directory with your other Unraid app data. If the Compose Manager project files are lost, follow [the Unraid recovery runbook](docs/UNRAID_RECOVERY.md) before recreating the stack.

For a private GHCR package, log in once on Unraid before pulling:

```sh
docker login ghcr.io --username YOUR_GITHUB_USERNAME
```

Enter a personal access token (classic) with `read:packages` when prompted. Docker stores the login on the Unraid host; do not put this token in the Compose file or repository.

## Run locally with Docker Compose

1. Create a Warcraft Logs **V2 API client** in the Warcraft Logs account client management page.
2. Copy `.env.example` to `.env`, then set `WCL_CLIENT_ID` and `WCL_CLIENT_SECRET`.
3. Run `docker compose up --build -d` from this directory.
4. Open `http://localhost:8080` on the local machine. If running Docker inside WSL 2, localhost forwarding is usually available; otherwise get the WSL address with `hostname -I` inside Ubuntu and open `http://WSL_ADDRESS:8080` from Windows. Set `LOGTASTIQ_PORT` to change the host port or `LOGTASTIQ_BIND_ADDRESS` to change the bind address.
5. Visit `/api/health` to check the Logtastiq API. Compose keeps its existing SQLite volume name so current cache data remains available.

## Local development

Backend: `cd backend && pip install -r requirements.txt && uvicorn app.main:app --reload --port 8000`.

Frontend: `cd frontend && npm install && npm run dev`. Vite proxies `/api` to `http://localhost:8000`.

Run `cd backend && pytest` for backend tests and `cd frontend && npm run build` for a production frontend build.

## Warcraft Logs API versions and schema

Warcraft Logs supports two API versions. **V1 is a REST API using a V1 key**, which provides access to non-private site data and has separate V1 documentation/playground. **V2 is GraphQL and uses OAuth client credentials**. Logtastiq uses V2; a V1 key cannot be used as the V2 client ID or secret. The V2 client-credentials exchange posts `grant_type=client_credentials` with HTTP Basic credentials to `https://www.warcraftlogs.com/oauth/token`; requests then send the returned Bearer token to GraphQL. Defaults are `https://fresh.warcraftlogs.com/api/v2/client` for Fresh GraphQL and the Warcraft Logs OAuth token URL. Both are backend settings. See the [Warcraft Logs API documentation](https://www.warcraftlogs.com/api/docs) and [Fresh V2 schema](https://fresh.warcraftlogs.com/v2-api-docs/warcraft/).

The report query follows documented `Query.reportData.report(code:)` fields: `code`, `title`, `startTime`, `endTime`, `zone { name }`, `guild { name }`, and `fights`. The Fresh `ReportFight` schema documents `id`, `encounterID`, `name`, `startTime`, `endTime`, `kill`, `fightPercentage`, and `friendlyPlayers`. Report start/end values are UNIX milliseconds; fight times are millisecond offsets from report start. Normalization derives report duration from report start/end and fight duration from fight end/start. Boss progression groups fights by nonzero `encounterID`, counting `kill: true` as kills and `kill: false` as wipes; it preserves null kill values without treating them as wipes.

Selected-fight review scopes the player roster to the fight's `friendlyPlayers`, then queries Warcraft Logs tables for damage, healing, damage taken, casts, interrupts, buffs, and debuffs. Friendly fire is computed from outgoing damage events whose source and target are both players in the selected fight, excluding NPC damage. The dashboard groups players by class for side-by-side comparison, lets each top-five board expand to the full roster, and shows player/ability uptime, death and interrupt timelines, and per-player review suggestions. Uptime views include reported raid buffs and debuff abilities such as armor debuffs, curses, and stings; values are based on the uptime and total-time values returned by Warcraft Logs. A raid learning plan turns survival, kick assignments, raid coverage, and cooldown planning into practical prompts for the next pull; its topics expand to show review steps and it does not label actions as mistakes where the report lacks the needed context. Itemization is summarized as average item level with separate enchant and gem counts/details, alongside auras and consumable-like casts returned by WCL. The top bar has a persistent text-size slider (defaulting to a larger middle setting) and persistent Dark, Light, Catppuccin Mocha, Tokyo Night, and Nord themes. A build identifier and UTC build date show which GitHub-built frontend is running. Some optional fields depend on the report, and consumable matching is heuristic, so absent detail is labeled unavailable rather than treated as proof that an item was not used. Suggestions are evidence-led prompts, not grades or class-specific rotation prescriptions. API usage is observable via `rateLimitData { limitPerHour pointsSpentThisHour pointsResetIn }`; the app does not assume one fixed quota.

The encounter review can compare a selected kill against two public cohorts: **Recent peer parses** asks WCL for same-spec, item-level-bracket rankings surfaced through up to ten characters in the selected raid, while **Top execution kills** uses the encounter leaderboard. For wipe pulls, **Same-report attempts** compares other wipes in the same report, using WCL's reported fight percentage to keep strict and balanced cohorts within ±10 or ±20 percentage points when that value is available. The service examines up to 25 candidates in batches and returns up to five that pass the selected filters. All sources verify encounter, difficulty, kill/wipe state, and raid size. Strict and balanced modes also filter by pull duration (±10% or ±20%), class composition (at least 80% or 60% overlap), and average item level (within ±3 or ±6) when data is available; broad mode relaxes these filters. The comparison summarizes raid DPS/HPS, damage taken per second, deaths, landed interrupts, and per-player DPS/HPS, damage taken, ability uptime, and cast rates. Each reference report contributes one sample per player metric; when possible, exact-spec peers are preferred and same-class players with unknown specs are fallback matches. Review highlights need at least three matched logs and say which fields to inspect, rather than assigning blame. Recent references are a small, roster-seeded sample, not a representative random baseline; execution kills are aspirational. Same-report attempts can have strategy and roster changes and are not aligned by named encounter phase. Role, assignment, mechanics, cooldown availability, and strategy still affect comparisons. Damage taken, output, and successful interrupts do not diagnose mistakes or establish missed kick opportunities. WCL percentile and best-score rankings for the selected pull are shown separately from these cohort comparisons.

## Report workflow

Live updates stop automatically after **2 hours** by default. Choose **Stop after** 30 minutes, 1 hour, 2 hours, or 4 hours before starting. Background time counts toward the deadline, which is saved in the report URL so reloading or reopening it does not restart polling. Changing the refresh interval does not extend the deadline. Choose **Off** to stop sooner; after stopping, choose a refresh interval to explicitly start a new timed session. Already loaded data stays visible.

Choose **Live updates** to check an ongoing public report every 30 seconds, 1 minute (default), 2 minutes, or 5 minutes. Paste the report URL and choose **ANALYZE LOG**. The report page lets you change the interval or turn it **Off**, and preserves your selected pull while adding new fights. Checks pause in background tabs. Someone must be uploading to the same report through Warcraft Logs for new data to appear. Failed updates retain the last loaded report and retry at the selected interval. Live checks fetch a fresh overview instead of waiting for the normal server cache; benchmark comparisons retain their existing cache lifetime. The regular Warcraft Logs and file-upload tabs remain available.

Paste a Forever URL such as `https://forever.warcraftlogs.com/reports/REPORTCODE` and choose **ANALYZE LOG**. For older Fresh bookmarks use `/reports/REPORTCODE?site=fresh`. The backend validates Fresh and Forever report URLs, keeps their caches separate, and uses the matching endpoint. It retrieves and normalizes report/fight data, and caches the JSON representations in SQLite for `CACHE_TTL_SECONDS` (default 900 seconds).

## Configuration

| Variable | Purpose |
| --- | --- |
| `WCL_CLIENT_ID`, `WCL_CLIENT_SECRET` | Backend-only V2 OAuth client credentials |
| `WCL_TOKEN_URL` | OAuth token endpoint |
| `WCL_FOREVER_CLIENT_ID` / `WCL_FOREVER_CLIENT_SECRET` | V2 credentials from a [Warcraft Logs Forever OAuth client](https://www.archon.gg/wow-forever/articles/help/api-documentation). Required for Forever reports only. |
| `WCL_GRAPHQL_URL` | Fresh V2 GraphQL endpoint |
| `DATABASE_URL` | SQLite URL; Compose uses the persistent volume |
| `CACHE_TTL_SECONDS` | Normalized report/fight cache lifetime |
| `FRONTEND_ORIGIN` | CORS origin for direct API access |
| `BRAND_PORTAL_NAME`, `BRAND_TAGLINE` | Public name and short description shown in the header/footer |
| `BRAND_LOGO_URL` | Optional same-origin image path or HTTPS logo URL; empty keeps the built-in icon |
| `BRAND_PRIMARY_COLOR`, `BRAND_ACCENT_COLOR` | Public brand colors as six-digit hex values |
| `LOGTASTIQ_PORT` | Optional nginx host port (default `8080`) |
| `LOGTASTIQ_BIND_ADDRESS` | Host interface Docker publishes on (default `0.0.0.0`, all interfaces) |

Unraid deployment uses `.env.unraid.example` and `docker-compose.unraid.yml`. `LOGTASTIQ_BACKEND_IMAGE` and `LOGTASTIQ_FRONTEND_IMAGE` can override the default GHCR `latest` tags to pin a release or commit image. Compose still accepts the former `HELLOTHERELOGS_*` variables so existing Unraid environment files keep working.

Brand settings are served by the read-only `/api/config` endpoint and contain only public display values. They never include Warcraft Logs credentials. Colors must be six-digit hex values; logo URLs must use a same-origin path or HTTPS.

## Contributing

See [AGENTS.md](AGENTS.md) for repository conventions and [PROJECT_STATUS.md](PROJECT_STATUS.md) for the implementation handoff, current limitations, and next analysis work.
