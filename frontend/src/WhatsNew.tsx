import { useRef } from 'react'

const releases = [
  ['3.2.1', 'Same-spec rotation comparisons', 'Rotation Inspector compares casts per minute with players of your specialization on that pull. If a spec is missing, you can still review your own casts.'],
  ['3.2.0', 'Boss targets and swaps', 'In Rotations, choose Tanks and open Boss targets and swaps. See when bosses changed targets, who was targeted and how much incoming damage they took during those intervals.'],
  ['3.1.0', 'All nine classes and Boss Homework', 'Open Rotations for Rogue, Priest, Paladin and Shaman checks. Find Boss Homework in My Performance and Raid Doctor, compare assignments with events in Raid Planner and review overlapping cooldowns in Replay.'],
  ['3.0.0', 'Raid Night Wrapped and Class Inspector', 'Open Recap for Raid Night Wrapped and a Discord debrief, or Raid Awards for Bingo and Mana Sponsor. Compare pulls in Replay, model a faster kill in Compare and track player trends in Guild Progress. Rotations adds checks for Warlocks, Hunters, Mages, Warriors and Druids.'],
  ['2.10.0', 'Class Inspector and talent comparisons', 'Open Rotations and choose a player by class. Under Talents, select Show differences to see popular picks, unusual choices and rank gaps with at least three comparable builds.'],
  ['2.9.0', 'Raid Doctor', 'In the modern view, choose Raid Doctor under Selected pull. Set a pace target, review up to three priorities and open any DPS player’s rotation from the gap table.'],
  ['2.8.0', 'Boss awards', 'Open Raid Awards and choose Reveal awards. Filter by boss to see each raider’s Nemesis, time spent dead in Floor Inspector and who stood last on wipes in Survivor.'],
  ['2.7.0', 'Replay bookmarks', 'Jump from a cast gap in Phases straight to Replay with the player selected. Save up to 12 named moments per pull in this browser, then jump back, rename or remove them. Bookmarks are available on Warcraft Logs reports.'],
  ['2.6.0', 'Phase and cast gap review', 'Open Rotations, choose Analyze and select Phases. Compare casts with one matched peer by phase or elapsed time, see recorded death intervals and label gaps for movement, assignments or unavailable targets.'],
  ['2.5.0', 'Role reviews and clearer raid reports', 'In Rotations, choose Healers or Tanks to compare role metrics, inspect healing around deaths and check defensive uptime. Survival opens on deaths by ability. Recap, Wipe Detective, Replay, Readiness and raid timing explain the evidence behind their totals.'],
  ['2.4.0', 'Clearer player reviews', 'My Performance shows the first death, cast activity in full five-second windows and each measured buff separately. Compare highlights what to review and distinguishes averages from percentile targets.'],
  ['2.3.0', 'Forever talent trees', 'Open Rotations, choose Analyze beside a player and select Talents. See all three class trees, hover for ranks and peer picks, or click to pin a talent.'],
  ['2.2.2', 'Clearer cast gaps', 'Open the full cast timeline to see gaps highlighted at your selected threshold. Single-player reviews hide redundant selectors.'],
  ['2.2.1', 'More rotation matches', 'Rotations now lets you include other specializations of the same class and role when exact matches are scarce. Check the reference builds before comparing talents and casts.'],
  ['2.2.0', 'Rotation Inspector and raid times', 'Open Rotations to rank DPS gaps and investigate deaths, targets, cast mix, debuffs, talents and gear by player. Raid times compares matched reports and separates boss kills, wipes, trash and gaps.'],
  ['2.1.1', 'More reliable report loading', 'Recover missing player lists without downloading the full fight again. Large caches clear expired entries in small batches.'],
  ['2.1.0', 'Boss goals and replay maps', 'Compare confirmed kills against P80 or set a boss time. Review DPS gaps, deaths, incoming damage and healing. Replay shows movement samples and dispel locations. Efficiency compares time between kills.'],
  ['2.0.1', 'Clearer raid comparisons', 'Compare faster or slower kills with any composition and up to 20% difference in raid size. See all eight rows together and check how many healing entries include overhealing. Missing values stay out of the average.'],
  ['2.0.0', 'Personal raid coach', 'Open Compare and choose the raid or a player to see eight metrics, matched averages and next-raid tips. Readiness now lists ranged weapons, scopes and ammo when reported. Pick Christmas under Color theme for festive lights and evergreen panels.'],
  ['1.9.0', 'Raid leader assistant', 'Open Team → Raid planner to suggest assignments from recorded abilities, edit primary and backup duties, check for gaps and copy a Discord briefing.'],
  ['1.8.0', 'Guild progress', 'Open Entire raid → Guild Progress to save nights in this browser. Compare matching bosses, attendance, wipe counts, composition, survival and fastest kills. Remove saved nights at any time.'],
  ['1.7.0', 'Raid readiness', 'Open Readiness on a boss pull to check gear, class buffs, world buffs, potion timing and protection needs. Estimate supplies using raid duration and recorded wipes.'],
  ['1.6.0', 'Player report cards', 'In My Performance, choose a player and explore six evidence-backed measures. Review survival streaks, compare similar teammates and set personal utility and cooldown targets. Follow View on Warcraft Logs to inspect source data.'],
  ['1.5.0', 'Wipe Detective and Raid Awards', 'Find recurring death clusters and compare raid pressure with a kill. Reveal ten raid and pull awards, then download anonymous cards for Discord.'],
  ['1.4.0', 'Raid support', 'Open Replay to review dispels, healer mana and defensives during damage spikes. In Survival → Progression, set a wipe call after a chosen number of deaths.'],
  ['1.3.0', 'Raid efficiency', 'See boss and trash time, review wipes, set a reset target and compare two raid nights under Entire raid → Efficiency.'],
  ['1.2.1', 'Raid duration', 'The raid overview now shows hours and minutes. Individual pull timers still show minutes and seconds.'],
  ['1.2.0', 'Practice a pull', 'Use Replay to step through raid damage and casts, compare openers and review recurring wipe mechanics. The desktop sidebar groups raid and pull views. Open underlined debuffs for Forever spell text.'],
  ['1.1.0', 'My Performance', 'Choose a player to review ability timing, consumables and equipment. Compare matched Forever kills and copy an editable shopping list for your next raid.'],
  ['1.0.0', 'Raid recap', 'Open a report for next-raid priorities, survival awards and personal results. Filter by player or ability, then preview an anonymous Discord summary or copy a report link.'],
  ['0.9.1', 'Choose your layout', 'Modern adds report shortcuts, clickable pulls and quick links to raid guides. Switch to Classic in the header. Your theme and text size work with both.'],
  ['0.9.0', 'Plan the next pull', 'Open Class review → Raid planner to save assignments and backups, check roster coverage and review casts, dispels, healing and damage together.'],
  ['0.8.0', 'Track progression', 'Open Raid survival → Progression to compare wipes and kills at the same time, review repeated deaths and compare two raid nights.'],
  ['0.7.2', 'Choose your comparison', 'Compare with slightly faster raids that bring similar classes, or switch to top speed kills. Pick a matched raid in Rotation Inspector to review its casts.'],
  ['0.7.1', 'Review every Forever raid', 'Find Onyxia, Barrow Deeps and Hyjal Summit in the Learning Center. Uploaded logs now use the raid’s size for ranked comparisons.'],
  ['0.7.0', 'Inspect your rotation', 'Choose a player in Class review to replay their opener, explore cast gaps, test cooldown timing and compare with ranked kills.'],
  ['0.6.0', 'Check class assignments', 'Open Class review to compare casts across pulls, check curse assignments on each target and see who had raid buffs.'],
  ['0.5.0', 'Prepare for the next pull', 'Explore Forever guides, role loadouts and consumables from 15 ranked kills. Open Hall of Shame directly under Raid survival.'],
  ['0.4.0', 'Review mechanics', 'Find ground damage by player and compare interrupts with enemy casts that got through.'],
  ['0.3.0', 'Learn from wipes', 'Sort deaths by time or ability, replay the last ten seconds, and see who died first. Try the optional Hall of Shame.'],
  ['0.2.1', 'Check your version', 'See the release number and build date in the header.'],
  ['0.2.0', 'Filter raid deaths', 'Choose a killing ability to see every matching death and the number of unique players across the raid.'],
]

export function WhatsNew() {
  const dialog = useRef<HTMLDialogElement>(null)
  return <>
    <button className="news-trigger" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>What’s new</button>
    <dialog className="news-dialog" ref={dialog} aria-labelledby="news-title">
      <div><h2 id="news-title">What’s new</h2><form method="dialog"><button autoFocus>Close</button></form></div>
      {releases.map(([version, title, summary]) => <section key={version}>
        <h3><span>v{version}</span> {title}</h3><p>{summary}</p>
      </section>)}
    </dialog>
  </>
}
