# Logtastiq project status and handoff

This file is the persistent handoff for contributors continuing Logtastiq. Read it with `AGENTS.md` before implementation work, then update it when the project state changes.

## Rotation comparisons in v3.2.1

Rotation Inspector uses the selected pull’s class and specialization for ranked casts and selected raids. The broader DPS overview stays available. When a specialization is missing, show the individual timeline without a cast benchmark. Class review cache v4 and ranked rotation cache v3 keep older results separate.

## Boss targets and swaps in v3.2.0

Forever loads the Threat table and incoming damage only when expanded. Timings use the union of boss intervals for each player. Adds are excluded as targeting sources. The damage rate includes all incoming sources within these intervals. Incomplete damage pages suppress rates. Numeric threat values and peer targeting averages remain unavailable.

In Rotations, choose Tanks and open Boss targets and swaps. See when bosses changed targets, who was targeted and how much incoming damage they took during those intervals. See #103.

## All nine classes and Boss Homework in v3.1.0

Open Rotations for Rogue, Priest, Paladin and Shaman checks. Find Boss Homework in My Performance and Raid Doctor, compare assignments with events in Raid Planner and review overlapping cooldowns in Replay. See #149.

## Integrated raid review features

Class Inspector covers all nine Forever classes. Replay uses practice:v7 and the assignment tracker uses planner:v2. Shield gains and losses with identical timestamps have unknown coverage. Live planner evidence cannot confirm immunity without explicit events. Both layouts include keyboard focus and evidence controls (#139).

## Rogue Mechanics (#144)

Rotations shows named finisher casts, paired poison debuffs per target and saved assignments. Replay cache v7 includes explicit Rogue combo point amounts and costs. Check resource availability on Forever before release. Missing samples leave spending unknown. Poison intervals cannot establish weapon coatings.

## Priest Class Inspector (#145)

On Forever, select a Priest in Rotations and open Priest Mechanics. Effective healing share requires recorded healing and overhealing. Comparison requires three matched healer kills with the same specialization. Review cast and removal timestamps alongside saved assignments. Shield durations require paired gains and losses per recipient. Absorption and mana costs remain unmeasured.

## Paladin Class Inspector (#146)

In Forever Rotations, open Paladin Mechanics for blessing events, Judgement casts and defensive cooldowns. Judgement coverage requires paired events for one source, spell and target instance. English spell names only. Verify live debuff events after deployment.

## Shaman Class Inspector (#147)

On Forever, open Rotations and select Shaman Mechanics. Totem casts and paired buff durations are separate. Only English spell names ending in “Totem” and buffs attributed directly to the selected player are tracked. Check recorded interrupts, healing casts and saved assignments against timestamped log links. Effective share requires healing and overhealing totals. Comparisons require three matching healer kills with the same spec.

## Replay cooldown coordination (#129)

Open Replay → Defensives for the selected pull. Contiguous overlaps of distinct tracked defensives are grouped by recipient. Total time counts concurrent recipients once. Planned marks are manual and clear on leaving the view. Missing pairs or partial streams limit interpretation. The five highest three-second damage windows include hit evidence. Verify buff sources and jumps on live Forever before release. Keep practice:v7 for both cache reads and refresh eviction when combining with #164.

## Boss Homework (#131)

In a Forever report, expand Boss Homework in My Performance or open it from Raid Doctor in Modern. Review the first death from the latest matching pull with a death among the last three completed attempts, one five-second cast gap and one explicit gear check when available. Guide prompts use the selected class and role without requiring a prior report. Checkmarks stay in this browser tab for the report, pull, player and role settings.

## Raid Night Wrapped and Class Inspector in v3.0.0

Raid Bingo (#134) uses nine fixed challenges on completed boss pulls. Each tile points to the first qualifying pull. Sharing copies only challenge titles and the grid. Report identifiers, timestamps and names stay out of the preview.


Open Recap for Raid Night Wrapped and a Discord debrief, or Raid Awards for Bingo and Mana Sponsor. Compare pulls in Replay, model a faster kill in Compare and track player trends in Guild Progress. Rotations adds checks for Warlocks, Hunters, Mages, Warriors and Druids. See #149.

## What-if simulator (#133, v3.0.0)

Open Compare and expand What-if simulator. The shared DPS percentile uses one matched kill per other report, with at least three reports. The estimate holds total logged damage constant. For a wipe, enter a shorter reset time against the next consecutive same-boss, same-difficulty attempt. The gap may include breaks. No independent death or debuff gain is assumed. The API calculates alternatives from existing comparison data without new Warcraft Logs requests or persistent scenario storage.

## Guild Progress player trends (#126)

Open Entire raid → Guild Progress, select an encounter and load player data before saving. Each pending pull uses cached fight analysis when available. Saved histories stay in the browser. Choose kills or wipes to review output, deaths, repeated killing blows, potion use and improvements. Records require an explicitly confirmed complete night with known difficulty and full rosters. Older saves retain attendance and need a new save for records. Cross-night player trends require a character GUID, region, realm, class, spec and role.

## Raid Night Wrapped (#127, v3.0.0)

Open Raid Night Wrapped from a linked report’s Recap or append `#wrapped` to the report URL. The anonymous Markdown preview and JSON export cover the full report, including ties and exclusions. Times are report records grouped by encounter and difficulty. No automatic posting.

## Warlock Class Inspector (#140)

In Forever Rotations, select a Warlock and open Warlock. Check saved curse assignments against casts and possible replacements. Expand target rows for aura timestamps. Uptime uses the whole pull and is withheld for incomplete or ambiguous intervals. Life Tap shows timing only.

## Mage Class Inspector (#142, v3.0.0)

Choose a Forever Mage in Rotations and open Mage for timestamped spell shares, sampled mana, recovery casts and saved assignments. Cooldown offsets use the nearest recorded Bloodlust or Heroism gain on that player after pull start. Partial casts or buffs suppress offsets. Samples cannot establish mana restored or continuous resource levels.

## Warrior Mechanics (#143, v3.0.0)

In Forever Rotations, select a Warrior and open Warrior Mechanics. Rage and cast costs require explicit replay resources. Execute timing cannot establish phase eligibility. Sunder coverage requires complete, single-source intervals per target.
## Replay distance (#137, calibration pending)

The three saved Forever replays report map ID 0. No map or floor scale is approved yet. Before enabling yardage, validate coordinates against known events for #98 and record the calibration in `distance.VERIFIED_SCALES`. Check live replay payloads for floor and teleport metadata. Unmarked short teleports can resemble ordinary movement. Estimates sum straight segments with gaps up to two seconds and speeds up to ten yards per second. These conservative cutoffs can exclude fast movement. Only verified segments draw trails.
## Mana Sponsor (#136, v3.0.0)

In Raid Awards, reveal awards and expand Mana Sponsor under Boss awards. It ranks recipients of external Innervate applications on completed boss pulls. Show names enables Warcraft Logs links. The on-demand buff query requires a complete page and checks spell 29166 against report metadata when events exist. Verify the query on all three Forever raids before release.

## Class Inspector and talent comparisons in v2.10.0

Open Rotations and choose a player by class. Under Talents, select Show differences to see popular picks, unusual choices and rank gaps with at least three comparable builds. See #122.

## Talent comparison overlay (#122, v2.10.0)

In Rotations, choose Analyze → Talents → Show differences. Markers require a readable build and three valid peers in the percentile band. Smaller samples still show counts and means.

## Raid Doctor in v2.9.0

In the modern view, choose Raid Doctor under Selected pull. Set a pace target, review up to three priorities and open any DPS player’s rotation from the gap table. See #123.

## Class Inspector selector (#125, v2.10.0)

In Forever Rotations, use Class Inspector to switch between pull participants grouped by class. Choosing a player resets matching to the same spec and role. Class-specific checks remain tracked in #140–148.

## Boss awards in v2.8.0

Open Raid Awards and choose Reveal awards. Filter by boss to see each raider’s Nemesis, time spent dead in Floor Inspector and who stood last on wipes in Survivor. See #124, #135 and #138.

## Replay bookmarks in v2.7.0

Jump from a cast gap in Phases straight to Replay with the player selected. Save up to 12 named moments per pull in this browser, then jump back, rename or remove them. Bookmarks are available on Warcraft Logs reports. See #121.

## Phase and cast gap review in v2.6.0

Open Rotations, choose Analyze and select Phases. Compare casts with one matched peer by phase or elapsed time, see recorded death intervals and label gaps for movement, assignments or unavailable targets. See #99.

## Role reviews and clearer raid reports in v2.5.0

In Rotations, choose Healers or Tanks to compare role metrics, inspect healing around deaths and check defensive uptime. Survival opens on deaths by ability. Recap, Wipe Detective, Replay, Readiness and raid timing explain the evidence behind their totals. See #103.

## Clearer player reviews in v2.4.0

My Performance shows the first death, cast activity in full five-second windows and each measured buff separately. Compare highlights what to review and distinguishes averages from percentile targets. See #106.

## Forever talent trees in v2.3.0

Open Rotations, choose Analyze beside a player and select Talents. See all three class trees, hover for ranks and peer picks, or click to pin a talent. See #102.

## Clearer cast gaps in v2.2.2

Open the full cast timeline to see gaps highlighted at your selected threshold. Single-player reviews hide redundant selectors. See #99.

## More rotation matches in v2.2.1

Rotations now lets you include other specializations of the same class and role when exact matches are scarce. Check the reference builds before comparing talents and casts. See #99.

## Rotation Inspector and raid times in v2.2.0

Open Rotations to rank DPS gaps and investigate deaths, targets, cast mix, debuffs, talents and gear by player. Raid times compares matched reports and separates boss kills, wipes, trash and gaps. See #99, #100 and #102. Percentile groups use matching class, specialization and role from at least three confirmed reference kills. Missing talent names retain IDs. Raid times uses the existing site-aware report endpoint, with no separate database or new access requirements.

## More reliable report loading in v2.1.1

Recover missing player lists without downloading the full fight again. Large caches clear expired entries in small batches. See #96.

## Boss goals and replay maps in v2.1.0

Compare confirmed kills against P80 or set a boss time. Review DPS gaps, deaths, incoming damage and healing. Replay shows movement samples and dispel locations. Efficiency compares time between kills. See #96.

The box plots use up to five matching kills. Zone statistics are external links. Damage taken uses the recipient grouping in both GraphQL queries. Replay uses cast positions aged up to three seconds and omits missing points. The slider previews percentages until release. Reports over 12 hours old default to a 24-hour SQLite cache, while rankings and live reports retain the short TTL. Benchmark requests load on Compare and Team in Modern. See #97 through #100 for remaining work.

## Clearer raid comparisons in v2.0.1

Compare faster or slower kills with any composition and up to 20% difference in raid size. See all eight rows together and check how many healing entries include overhealing. Missing values stay out of the average. See #96.

## Personal raid coach in v2.0.0

Open Compare and choose the raid or a player to see eight metrics, matched averages and next-raid tips. Readiness now lists ranged weapons, scopes and ammo when reported. Pick Christmas under Color theme for festive lights and evergreen panels. See #96.

## Raid leader assistant in v1.9.0

Open Team → Raid planner to suggest assignments from recorded abilities, edit primary and backup duties, check for gaps and copy a Discord briefing. See #95.

## Guild progress in v1.8.0

Open Entire raid → Guild Progress to save nights in this browser. Compare matching bosses, attendance, wipe counts, composition, survival and fastest kills. Remove saved nights at any time. See #94.

## Raid readiness in v1.7.0

Open Readiness on a boss pull to check gear, class buffs, world buffs, potion timing and protection needs. Estimate supplies using raid duration and recorded wipes. See #93.

## Player report cards in v1.6.0

My Performance shows six inspectable measures for #92. Survival uses completed attempts against the selected boss and difficulty in this report. Rotation activity counts five-second windows with non-auto casts. Peer comparisons require recorded role, class and average item level within five levels. Consumables use measured buff uptime. Mechanics use user-selected raid damage windows. Cooldown and utility targets require user input. These measures are separate and do not imply overall player skill.

## Wipe Detective and Raid Awards in v1.5.0

The Entire raid sidebar includes Wipe Detective (#90) and Raid Awards (#91) for Warcraft Logs reports. Detective looks for three distinct deaths in five seconds, reports a window up to 15 seconds long and labels shorter kill comparisons. Playback v3 adds per-second incoming damage and healing, curse applications, low-health healing and first output timings. These observations do not establish cause. Three awards use completed pulls across the raid and seven use a selected pull. PNG exports use anonymous names by default. Most Improved needs a second report with matching bosses, difficulty, name and class.

## Raid support in v1.4.0

Survival → Progression can truncate a wipe at the Nth raid death, retaining ties and manual overrides. Replay → Raid support uses the on-demand v2 playback cache for dispel windows, sampled caster mana, incoming damage and paired defensive buffs. Earlier pull comparisons stay within one report, boss and difficulty. Unmatched removals have no inferred expiry cause. Defensive IDs and names are deliberately limited. Buff overlap cannot establish actual mitigation. The three support tabs require Warcraft Logs data. Tracked in #86–#89.

## Raid efficiency in v1.3.0

Entire raid → Efficiency reads existing Warcraft Logs report intervals. Boss intervals take precedence over overlapping trash. A reset requires an immediate retry of the same encounter after a wipe. The savings estimate excludes resets of ten minutes or longer by default. Missing trash records, travel, planned breaks and logging gaps can all affect the results. Compare nights accepts another report on the active site. Local uploads lack the full report clock. Tracked in #85.

## Boss practice and report navigation in v1.2.0

Replay requests a separate paginated class-review stream on demand. Three-second totals retain provider and target attribution for player output and healing. Mana and position are cast samples. No interpolation is used. The modern interface groups report and pull views, while Classic keeps scrolling. The board tracks the release in #69.

Warcraft Logs Forever report and game ability types did not expose descriptions during verification. The separate Forever spell endpoint caches plain text by spell ID in SQLite for at most 15 minutes. A new lookup checks the upstream title, and the client compares the ID and name against the report. The backend requires outbound HTTPS to forever.warcraftdb.com for this optional feature. Do not infer a historical rank or substitute another game's text.

## Personal coaching in v1.1.0

My Performance uses selected-pull class events, personal incoming damage and equipment metadata. Overrides are transient. Uploaded reports default to Forever. Ranked preparation uses rotation cache v2, up to three distinct reports before filtering, and optional pull-start aura and temporary weapon enchant evidence. Tank peers, unknown gear, charge counts and exact resource levels remain unavailable. The tool reports timing prompts without estimating lost casts or DPS.

Practice and replay shipped in v1.2.0 (#69).

## Raid recap in v1.0.0

Recap reuses progression data and the upload parser. Missing event history offers a manual retry. The rankings describe recorded survival only. Filtered links use a report-relative roster position, so roster changes in live reports can shift player selection. Summary text and name consent stay in memory. The planner shortcut selects the relevant pull and opens the assignment editor.

Personal coaching and consumables move to v1.1.0 (#68). Boss practice and replay move to v1.2.0 (#69).

## Layouts in v0.9.1

Modern is the default. The header also offers Classic and keeps the existing themes and text scale. Layout persists in browser storage under `logtastiq-layout`. Report navigation follows available sections, including uploaded logs. No server configuration or data migration is needed.

## Raid planner in v0.9.0

Planner-only event streams load on demand for the selected pull. The planner stores timed assignments in browser local storage and keeps ready checks in memory. Explicit targets define eligible party members. Healing is grouped by provider and recipient in three-second buckets. These logs cannot establish exact totem range or healing intent.

## Progression in v0.8.0

Progression combines raid deaths with optional phase, boss HP, resurrection and report-level role metadata. The same dashboard accepts uploads with fewer fields. Time alignment and manual wipe cutoffs are local to the current view. Cross-report player matching requires explicit opt-in. Recheck phase coverage as Forever reports evolve.

## Raid comparisons in v0.7.2

The UI defaults to nearby kills and offers top speed kills separately. Nearby matching samples public ranking pages 1–20, filters by roster size and class overlap, and verifies fight details. Empty results stay empty. Same-report progression remains the default for wipes.

## Forever raids in v0.7.1

Warcraft Logs zones 3001, 3002 and 3003 supply 23 encounters. Uploaded comparisons use the canonical raid size. Eight new speed kills supply ability and consumable examples. Recheck Sonya Darkhallow and Umbrinoth for rankings before adding boss-specific guidance.

## Rotation Inspector in v0.7.0

Ranked comparisons sample up to three different public reports from the first five eligible sources. Incomplete or ambiguous matches are skipped. Specialization and duration are displayed, not matched. The cooldown model uses a user-entered interval, with no resets or charges. See issues #66 through #70 for proposed follow-ups.

## Class review in v0.6.0

Forever and Fresh use on-demand fight event streams. Uploaded logs use GUIDs and signature spells. Assignment windows are temporary and coverage estimates assume an observed aura lasts until removal or window end. Only observed evidence can establish a target switch.

## Product

Logtastiq is a self-hosted Warcraft Logs Fresh raid analysis app, currently aimed at Classic Fresh reports. The user wants a guild improvement tool with raid-wide and per-player views: damage, healing, ability/buff uptime, deaths, interrupts, and practical suggestions. The intent is to keep expanding this into an evidence-led review tool, not just a report viewer.

## In review · Discord debrief (#132)

Report Recap offers an editable Discord preview for the current selection. FastAPI formats up to five recent pulls and three matching death priorities. The browser adds Raid Doctor first-death guidance and up to three locally saved assignments by site, boss and difficulty. Names are opt-in. Evidence links open the original roster. Local uploads retain the existing in-browser Share recap flow. Human merge and live verification are pending.

## Current state
- Hunter Class Inspector (#141) in Forever Rotations shows shots, casts between Auto Shots, traps, saved assignments and explicit ammunition. Class review v3 separates casts by pets with a verified Hunter owner. Five-second windows measure recorded activity only. Exact pet uptime requires additional presence evidence. Partial casts suppress interval and activity estimates.

- Druid Mechanics in Forever Class Inspector shows form and utility casts, paired healing buffs by recipient, saved assignments and recorded mana gains. Missing or partial resource history cannot establish regeneration rates.

- v0.5.0 includes a dated Forever speed-kill snapshot in `frontend/src/forever-kills.json`. Each source is a ranked public kill. Refresh by querying speed rankings for encounters 3337, 3346 and 3349 at difficulty 3 and size 20, then deduplicate Casts and CombatantInfo by friendly actor ID per item. Keep source links and sample date current. Live WCL validation required both start and end time on incoming damage and lowercase execution ranking metric.

- v0.5.0 exposes all three raid survival views directly and adds What’s new plus 26 boss plans including all 13 Forever Hyjal encounters with role assignments, pre-pull checks and consumable suggestions. The selected player’s incoming school totals come from the same damage events as Mechanics review. Roles, build and version are user selections. Numeric masks and school names map to single schools where possible. Mixed or unknown damage is excluded from potion triggers.
- v0.4.0 adds on-demand per-pull incoming damage and an encounter-specific ground effect and interrupt review. WCL pages must complete before totals are displayed. Uploads retain all damage sources by player GUID.

- v0.3.0 adds chronological and alphabetical raid death sorting, boss survival and wipe summaries, an optional Hall of Shame and ten-second damage and healing replays. Public report replays require a recorded death and load on demand. Uploaded log rosters are inferred.

- Raid-wide deaths (v0.2.0, #51) load on demand via `GET /reports/{code}/deaths`. Live refresh clears the site-specific cache. Incomplete streams fail visibly after 20 pages or an invalid cursor. Uploaded logs retain player GUIDs and deaths outside boss encounters.

- Public Fresh and Forever report URLs select their own Warcraft Logs GraphQL endpoint. Forever links retain the site through live refresh, selected-fight analysis, and benchmarks. Explicit Fresh links and cache keys still work. Bare report routes default to Forever. The API falls back to Fresh on installations without a Forever client ID. Forever uses a separate OAuth client configured through `WCL_FOREVER_CLIENT_ID` and `WCL_FOREVER_CLIENT_SECRET`.

- Live polling now has a wall-clock deadline: 30/60/120/240 minutes (default two hours), persisted as `until` in the report URL. Background time and reloads do not extend it; changing frequency preserves the deadline. Expired sessions require explicit restart. Request-time and retry guards prevent fresh live checks after expiry, and live report/analysis/benchmark queries do not automatically refetch on focus/reconnect. Already-started requests can finish; reopening an expired URL may load the ordinary cached report once, but does not restart live polling.
- Optional Live updates mode checks a public WCL report every 30/60/120/300 seconds while the tab is active. The report page can change/disable the interval (stored in its URL), keeps the selected pull, and retains loaded data on background errors. `GET /reports/{code}?refresh=true` bypasses the overview cache, updates the shared fights cache, and invalidates analysis for changed fights; the UI keys selected analysis by fight metadata. Benchmark cohorts remain cached and are not polled. This requires an external uploader updating the same report; it does not upload game logs. Late event corrections without changed fight metadata still follow normal analysis cache expiry.
- The React/TypeScript frontend lives in `frontend/`; the FastAPI backend lives in `backend/`.
- New instances default to the Logtastiq name and tagline. Operators can set the public portal name, tagline, optional logo, and two hex brand colors with `BRAND_*` environment variables; `/api/config` exposes only those display values. Both development and Unraid Compose pass the settings to the backend.
- Docker Compose serves the frontend through nginx on host port 8080 by default. Nginx proxies `/api` to FastAPI inside Compose. The root Compose file builds locally for development; `docker-compose.unraid.yml` pulls the published amd64 images from GHCR for server deployment.
- `.github/workflows/publish-images.yml` builds backend and frontend images on pull requests and publishes them on pushes to `main` and version tags. Main builds publish `latest` and commit SHA tags. GHCR packages under the Fantastiq Labs organization default to private; an admin must explicitly make both packages public for anonymous Unraid pulls, or configure registry login on Unraid for private pulls.
- Unraid uses `.env.unraid.example` as a template for backend WCL credentials and deployment settings. `docker-compose.unraid.yml` stores SQLite under `/mnt/user/appdata/logtastiq/data` by default. Compose Manager Plus can pull scheduled GHCR image updates; confirm plugin compatibility with the installed Unraid version.
- `scripts/auto-update.sh` provides an optional safe paired-image updater: it requires matching OCI source revision labels, backs up the SQLite database, deploys immutable image digests, checks backend/frontend health, and restores the previous digests on failure. PR #44 merged this implementation. It is **not enabled on Unraid**: an owner must verify the live Compose file/override and private `.env` paths, run it manually during a maintenance window, then configure the User Scripts schedule. See [the updater and recovery runbook](docs/UNRAID_RECOVERY.md).
- A recovery audit found that live containers can outlast their Compose Manager project files. Use [the Unraid recovery runbook](docs/UNRAID_RECOVERY.md) to compare live image pins, ports, env key names, and data mounts with the maintained Compose source before recreating a stack. A healthy running container alone does not prove that its deployment definition or updater is recoverable.
- Warcraft Logs V2 OAuth client credentials are loaded only in the backend. The user confirmed that valid V2 credentials fixed token acquisition and public Fresh reports now load. Do not ask the user to paste credentials and never inspect or commit `.env` contents.
- The report page shows report metadata, boss progression, attempts, and trash fights.
- A selected-pull review endpoint uses the selected fight's `friendlyPlayers` roster, WCL tables for damage, healing, damage taken, friendly fire, casts, interrupts, and buffs, plus death/interrupt/combatant events and player details where available. Results are cached using the existing SQLite cache and TTL.
- The analysis dashboard groups player comparisons by class, makes full leaderboards expandable, shows player and ability uptime, and gives per-player review prompts tied to recorded deaths, friendly fire, and uptime observations. It computes friendly fire from outgoing damage events where both source and target belong to the selected fight roster; NPC-target damage is excluded. Friendly fire is marked incomplete if event data is unavailable or still paginated after the bounded page fetch.
- Itemization summaries show average item level and separate enchant/gem counts and details, alongside auras and consumable-like casts. Missing event/detail payloads are labeled as unavailable. Consumables are identified heuristically by cast name; gear enrichment depends on WCL player detail payloads.
- The top bar includes persistent Dark, Light, Catppuccin Mocha, Tokyo Night, Nord, Logtastiq, Oiler, FREEDOM, and SOTABROR themes plus a persistent text-size slider. Existing saved appearance settings migrate to Logtastiq keys without changing their values. Oiler uses a dark offshore palette with subtle Norwegian flag colors; FREEDOM uses high-contrast US flag red side gutters, a blue full-width header, and soft off-white panels; SOTABROR uses bold Swedish blue and yellow with blue text on yellow panels. The default font scale is 1.1, centered in the slider's range; font sizes use `rem` so it scales the interface consistently.
- The frontend header shows the release tag and UTC build date. Untagged builds use the frontend package version with +build.N (GitHub Actions run number) or +local. Bump frontend/package.json when preparing a release.
- The encounter page includes a four-part learning plan for survival, interrupt assignments, raid coverage, and cooldown planning. It distinguishes observed evidence from topics that need review and states where the current report data cannot confirm an issue.
- The selected-pull view has three cohort sources: recent two-week parses surfaced through up to ten roster characters' same-spec, item-level-bracket rankings; public execution-ranked kills; or same-result attempts from the selected report. It examines up to 25 candidates in batches and returns up to five that pass duration, composition, and item-level filters. Wipes automatically use same-report wipe attempts, additionally matched by WCL's reported fight percentage (±10/20 percentage points in strict/balanced mode when present), rather than comparing against completed kills. WCL links are included.
- Benchmark analysis verifies encounter, difficulty, kill state, and raid size. Strict/balanced modes additionally apply duration, class-composition, and item-level filters when source data supports them; broad mode relaxes these filters. It compares raid DPS/HPS, damage taken per second, deaths, landed interrupts, and per-player DPS/HPS, damage taken, ability uptime, and cast rates. Per-player distributions give each reference report one sample; exact spec peers are preferred and unknown-spec same-class peers are fallback matches. Raid review highlights need at least three references and explain what data warrants follow-up. Cast differences can prompt a check for logged abilities absent on the selected pull when the cast table is available in at least three references; the prompt asks users to verify availability and assignments. Recent comparisons are roster-seeded and not representative random samples; execution-ranked kills are aspirational. Neither successful interrupts nor damage/output alone establish mistakes or missed-kick opportunities.
- Fight analysis also requests Warcraft Logs report rankings for two-week parses and best-score rankings. Where WCL returns player percentile fields, both appear separately in the class comparison; a low recent percentile prompts a review of cast choices and uptime. Percentiles are WCL context, not an explanation or a guild-composition-matched metric delta.
- Critical-moment names fall back to the selected-fight actor roster when WCL events provide actor IDs without names. Uptime parsing supports WCL's nested `data.auras` table shape, calculates percentages from `totalUptime` and `totalTime`, and includes a Debuffs table for class-applied debuffs.
- The home page offers Warcraft Logs URL analysis and direct `.txt`/`.log` combat-log upload. Local logs are parsed server-side without being sent to WCL; selected-boss views include a death timeline with the last logged hit, player damage-source breakdowns, separate player-applied and other-source boss debuffs, per-fight aura uptime, long-buff missing-player summaries, and estimated armor reduction. Uploads are capped at 160 MB. A WCL URL can be opened in a second tab beside local results.
- Aura review separates short player-applied encounter debuffs (caster, target, applications, and uptime as a share of the selected fight) from long-duration raid class buffs. Long-buff coverage compares each fight participant, shows whether the effect was active before pull, and reports missing log evidence. WCL views use the selected-fight roster, per-player aura uptime, and pull-start auras where returned; uploaded logs use aura intervals captured before and during the encounter.
- WCL report analysis lists all observed short debuffs on the selected boss, separates player and other sources, and shows fight-relative application/refresh timestamps beside each applier.
- WCL death events resolve `killingAbilityGameID` through report ability metadata and use `killerID` for the recorded killer in critical moments.
- Boss cast name resolution accepts WCL event and master-data ability ID variants; the report canvas is wider on desktop so class comparison tables have more room, while the table keeps horizontal scrolling for narrower screens.
- Boss-effect review groups TBC debuffs into armor reduction, spell and physical damage amplification, school/bleed effects, and raid sustain; it shows fight-relative uptime and provider when WCL supplies it. Uploaded logs use the same curated checklist. Competing armor reductions are called out, and no evidence is framed as a prompt to check roster, assignment, phase, and log coverage.
- Warcraft Logs boss-effect coverage now requests the hostile debuff event stream and maps caster and target actor IDs, grouping applications and apply-to-remove uptime by provider on the selected boss. Event paging is bounded to six pages; incomplete streams are labeled partial. Player review summaries expose available uptime rows and top incoming damage source before expanding details; preparation separates observed consumable casts from pull-start auras. WCL player buff uptime tables must be scoped by target actor ID and friendly hostility; the report-level Buffs response can otherwise be an ungrouped raid-wide aura list. The player query mirrors the linked WCL target/by/options=16 view. The combatant-info event contains pull-start auras and caster IDs, while playerDetails combatantInfo contains gear/stats but no aura snapshot, so these data shapes must remain separate. The analysis cache is versioned as `v7` after changing its response shape. The next-pull prompts include mechanics from the selected boss guide where available. Validate target-scoped Buffs responses against a public Fresh report before interpreting missing effects as absent.
- Enemy cast review uses WCL hostile cast and interrupt event streams plus uploaded-log cast events. It highlights a small encounter-specific set for Magtheridon (Blast Nova, Channeler Shadow Bolt Volley/Dark Mending), Kael’thas (Fireball/Pyroblast), and Illidari Council (Lady Malande’s Heal). A timeline distinguishes completed casts from interruptions; other casts remain visible for review. These priorities are an initial TBC ruleset, not a complete encounter script.
- Every selected report or uploaded-log encounter shows a boss reference panel. Curated Classic/TBC encounters include a concise guide summary and ability threat notes; all other encounters still show cast and incoming-damage observations from that pull and offer Wowhead lookups. Health is explicitly marked version/mode-specific when there is no trustworthy value for the selected log; never imply a guide number is the observed boss health.
- Warcraft Logs cast events may contain only `abilityGameID` and actor IDs. Fight analysis includes report master-data abilities and enemy actors so cast and boss/add source names resolve before checking the field guide; guide matching also accepts compound ability labels and hostile damage-table evidence.
- The observed in-fight buff view covers effects such as Bloodlust/Heroism, totems, party auras, and raid cooldown buffs with recipient counts and fight-relative uptime. It deliberately does not mark absent recipients as missing because totem, party, and cooldown coverage depends on group placement and assignments. Uploaded logs collect the same observations.
- Learning-plan topics use expandable disclosure cards so review steps can grow without crowding the encounter page.
- Suggestions and summaries are evidence-led review prompts, not grades or class/spec rotation prescriptions.
- The encounter review is organized around overall raid performance: survival, critical moments, roster composition, buff coverage, and then output context. Damage taken is presented as a signal to investigate, not automatically labeled avoidable; that judgment needs encounter mechanics and assignment context.
- Backend diagnostics log report failures and WCL OAuth/GraphQL failures. Keep secrets and bearer tokens out of logs.

## Important implementation details

- Compose route: `GET /api/reports/{report_code}/fights/{fight_id}/analysis`.
- Analysis query and caching live in `backend/app/services/report_service.py`; API routing and error mapping live in `backend/app/api/reports.py`.
- Current analysis fields use WCL `TableDataType` values `DamageDone`, `Healing`, `DamageTaken`, `Casts`, `Interrupts`, and `Buffs`, scoped to a fight ID. Death, interrupt, combatant, and per-player outgoing damage data are requested as event streams. Master data actors are filtered against the selected fight roster before returning them to the frontend.
- The UI is in `frontend/src/App.tsx`, with analysis-specific styles in `frontend/src/analysis.css`.
- WCL `table` responses are JSON-shaped and may contain nested data. Inspect real response shapes before writing analysis rules; do not assume the first scalar value or table row means the same thing across table types.
- Public client-credentials access cannot read private reports. The application currently expects accessible public Fresh reports.
- Do not equate raw DPS/HPS, zero interrupts, deaths, or buff uptime with player skill without encounter context, role/assignment context, and class/game-version-aware interpretation.

## Known limitations and next work

The current review is a first functional data layer, not the finished guild coach. In particular:

1. Validate analysis table shapes against representative Fresh reports. Source attribution, uptime meaning, and external-buff identification still depend on the actual WCL payload.
2. Expand dangerous-cast rules across raid bosses and validate enemy cast outcomes against WCL event payloads and encounter phases; the current priority table covers only a few TBC examples. Successful interrupts alone do not show whether kick coverage was complete.
3. Improve external raid buff attribution and party-assignment context. The current in-fight view is observed-only; do not infer a missing party/totem buff from raid-wide absence.
4. Build per-player and raid evidence summaries across pulls and progression attempts; distinguish role, class, assignment, fight length, and kill/wipe context.
5. Add class/spec/game-version-aware suggestions backed by explicit evidence or maintained rules. Keep recommendations explainable and label uncertainty; avoid unsupported benchmark claims.
6. Validate gear, gems, enchants, and consumables against real response samples; current enrichment shows reported item level/enchant/gem fields and detects likely consumable casts by name.
7. Finish paging death and interrupt event streams, and handle archive/access failures and API rate limits deliberately. Friendly damage follows event pagination with a bounded six-page cap. Cache expensive report analysis using the existing cache.
8. Add mocked backend coverage for analysis response shapes, invalid fight IDs, caching, and WCL failures. Build the frontend in an environment with npm dependencies installed.
9. Validate all benchmark cohorts against live Fresh response shapes and public reports. Recent matching queries up to ten roster characters, inspects up to 25 surfaced reports, and returns at most five; its sample is limited and potentially biased toward those profiles. Execution mode returns up to five leaderboard kills. Same-report attempts can have strategy and roster changes and are not aligned by named encounter phase. Improve role resolution, event-based phase matching, and uncertainty reporting for small cohorts. Validate cast, cooldown, and uptime table interpretation before adding stronger player-specific suggestions. Interrupt opportunities still need enemy cast/failure events; successful interrupts alone cannot establish missed kicks.
10. Validate uploaded-log armor-reduction estimates against the TBC build and real WCL response shapes. The client does not report direct boss armor values, and WCL's ability uptime rows may not include stack/provider detail. Live in-game logging and automatic WCL publishing need a separate authenticated client and upload workflow; neither is implemented.
11. The uploaded-log roster is inferred from player actors seen during the encounter, and long-buff coverage is listed only when a recognized buff appears on at least one participant. Boss debuff classification currently matches the target name to the encounter name. Uploaded death recaps show the nearest preceding damage event within 2.5 seconds; this is a last-hit clue and not definitive proof of the lethal blow. Logs that start after pre-pull applications cannot prove that a buff was absent; treat “not seen” as a log review prompt. Validate class/spec expectations and WCL aura shapes against more Fresh reports.
12. The curated TBC boss debuff families and high-priority cast list are informed by [Wowhead’s TBC raid buff/debuff guide](https://www.wowhead.com/tbc/guide/raid-buffs-debuffs-by-class-wow-burning-crusade-classic), [Magtheridon strategy](https://www.icy-veins.com/tbc-classic/magtheridons-lair-guide-strategy-abilities-loot), and [Kael’thas strategy](https://www.wowhead.com/tbc/guide/kaelthas-sunstrider-the-eye-tempest-keep-strategy-burning-crusade-classic). Warcraft Logs describes event timelines and aura bands in its [pin documentation](https://www.warcraftlogs.com/help/pins). Treat these sources as a starting point; validate Classic/Fresh spell naming and spell ranks against representative reports before broadening automated interpretation.
13. Boss reference data currently has curated ability notes for core Classic/TBC encounters and all five Mount Hyjal bosses used by the local example; other bosses get log-derived observations plus Wowhead lookup links. Numeric boss health is not embedded where mode/build/raid-size sources disagree or cannot be tied to the selected report. Broaden the guide catalog and validate the selected expansion/build before adding exact health/damage constants.

## Development and validation

- Live session limits have six Node regression tests covering expiry, background sleep, reloads, old URLs, malformed deadlines, manual stop, frequency changes, and explicit restart. `npm test` uses Node 22 type stripping without new dependencies and runs in the frontend Docker build. Browser-level live polling remains unverified.
- Live updates: `docker compose build frontend backend` passed, and containerized `pytest -q tests` passed all 33 tests, including cache bypass, new fights, changed-analysis invalidation, and preservation after upstream failure. Local `.venv` collection lacks `python-multipart`; the container has the declared dependency. No browser or live-uploader verification was available in this session.
- Fixed the report URL submit button staying busy after browser Back: submission state now clears on success/error and on back/forward-cache restoration. `docker compose build frontend` passed (TypeScript and Vite); browser Back behavior still needs manual verification in a browser.
- Full stack: `docker compose up --build -d`; stop with `docker compose down`.
- Backend tests: `cd backend && pytest`.
- Frontend build: `cd frontend && npm run build`.
- Current contributor shell may not have `npm` installed, and Docker socket access can be unavailable; report those limitations rather than assuming a build or live WCL query succeeded.
- For `feat/clean-player-comparison`, `.venv/bin/python -m pytest` passed all 17 backend tests and `docker compose build` passed, including the frontend `tsc -b` and Vite production build. No live Compose/WCL report validation has been run. `git diff --check` passes.
- For the current TBC raid-review work, `docker compose run ... pytest -q tests` passed all 31 backend tests; `docker compose build frontend backend` passed; and the frontend build passed after adding the boss reference panel and source-attributed boss effects. The uploaded sample parsed locally into eight encounter summaries with enemy cast and in-fight buff observations. The sample remains untracked and must not be included in commits. No live WCL report response has been validated for hostile debuff-event attribution.
- `feat/peer-log-benchmarks` was merged as PR #8 (`6b09600`); the main push workflow completed successfully and published backend and frontend GHCR images.
- `feat/benchmark-evidence-highlights` was merged as PR #9 (`842931e`); its main-branch workflow successfully published backend and frontend GHCR images.
- `feat/progression-attempt-benchmarks` was merged as PR #10 (`cfbfb67`); its main-branch image publish workflow completed successfully.
- On `feat/benchmark-ability-differences`, run `.venv/bin/python -m pytest -q` and `docker compose build` before publishing. Benchmark service tests use mocked ranking/report payloads; no live Fresh response or rendered browser comparison has been validated yet.
- Keep API calls server-side and use mocked Warcraft Logs responses in tests. Never make tests depend on private reports or real credentials.

## Local WSL development notes

The user currently develops from Ubuntu in WSL 2 and has accessed the app from a Windows 11 host. This is a development setup only; the intended long-term deployment is on a separate Unraid server using GHCR images. Backend port 8000 remains internal to Compose.

## Publishing preference

The user explicitly wants repository work pushed to GitHub by default. Finish coherent changes with a commit and push; do not leave completed work only in the local workspace. For substantial features or broad refactors, create a focused feature branch, push it, and open a GitHub pull request. Small fixes and documentation-only changes can go directly to `main` unless the user says otherwise. Check status and review staged files first; never stage `.env`, secrets, databases, or build output. Upstream is `origin` (`https://github.com/fantastiqlabs/logtastiq.git`).

## Replay comparison (#128, v3.0.0)

On a Warcraft Logs report, open Replay → Compare pulls. Select two completed pulls for the same boss and known difficulty. The shared clock starts at pull start or a matching phase visit and stops when either pull ends. Comparison uses report-local player IDs, three-second damage windows and the existing support spike list. Position samples expire after three seconds. Missing streams and unconfirmed rosters limit comparisons. Local uploads retain single replay.

## Assignment tracker (#130)

Open Raid planner → Assignment tracker for saved Interrupt, Dispel and Debuff duties. The browser sends numeric references, event kinds and elapsed times to the stateless correlation endpoint. Primary and backup events count separately. Other providers can indicate a handoff. Target names can cover multiple instances. Immunity is shown only when explicitly recorded. Verify on live Forever reports after merge.
