import {useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import {LogLink} from './LogLink'
import {stamp} from './history'
import './history.css'

type HistoryPull = {
  boss: string
  difficulty: number | null
  duration: number
  kill: boolean
  members: {name: string; job: string; died: boolean}[]
}

type SavedNight = {
  code: string
  group: string
  zone: string
  date: string
  combat: number
  pulls: HistoryPull[]
}

type BossMetric = {
  boss_key: string
  zone: string
  boss: string
  attempts: number
  kills: number
  wipes: number
  kill_rate: number
  avg_kill_time: number | null
  fastest_kill: number | null
  difficulty: number | null
}

type PlayerMetric = {
  player_key: string
  name: string
  job: string
  nights_attended: number
  pulls_attended: number
  deaths: number
  survival_rate: number | null
  best_overall: number | null
  boss_stats: BossMetric[]
}

type GuildRecord = {
  type: string
  boss_key: string
  boss: string
  time?: number
  count?: number
  description: string
}

type MostImproved = {
  name: string
  improvement_points: number
  first_half_rate: number
  second_half_rate: number
}

type SampleSizes = {
  total_pulls: number
  total_players: number
  pulls_per_player: number
  nights_sampled: number
}

type GuildProgressData = {
  report_code: string
  complete_nights_count: number
  total_nights: number
  incomplete_nights_excluded: number
  bosses: BossMetric[]
  players: PlayerMetric[]
  guild_records: GuildRecord[]
  most_improved: MostImproved[]
  sample_sizes: SampleSizes
}

const date = (when: string) => new Date(when).toLocaleDateString()
const pct = (clean: number, total: number) => Math.round(clean * 100 / total) + '%'
const formatTime = (ms: number | null) => {
  if (ms === null) return '—'
  const seconds = Math.floor(ms / 1000)
  const minutes = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${minutes}:${String(secs).padStart(2, '0')}`
}

export function GuildProgress({code, site, savedNights}: {code: string; site: string; savedNights: SavedNight[]}) {
  const [activeTab, setActiveTab] = useState<'overview' | 'players' | 'bosses' | 'records' | 'improvements'>('overview')

  const key = `logtastiq.guild-progress.${code}`
  const stored = localStorage.getItem(key)
  const initialData = stored ? JSON.parse(stored) : null

  const query = useQuery<GuildProgressData>({
    queryKey: ['guild-progress', code, savedNights],
    queryFn: async () => {
      const response = await fetch(`/api/reports/${code}/guild-progress`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({saved_nights: savedNights}),
      })
      if (!response.ok) throw new Error('Guild progress unavailable')
      return response.json()
    },
    initialData,
    staleTime: 60000,
    retry: false,
  })

  const data = query.data

  if (query.isError) {
    return (
      <section className="review guild-progress">
        <h3>Guild Progress</h3>
        <p role="alert">Could not load guild progress. <button onClick={() => query.refetch()}>Retry</button></p>
      </section>
    )
  }

  if (query.isLoading && !data) {
    return (
      <section className="review guild-progress">
        <h3>Guild Progress</h3>
        <p>Loading guild progress data…</p>
      </section>
    )
  }

  if (!data || !data.bosses.length) {
    return (
      <section className="review guild-progress">
        <h3>Guild Progress</h3>
        <p>No completed encounters found in saved nights.</p>
      </section>
    )
  }

  // Save data to localStorage for offline access
  if (data && !stored) {
    localStorage.setItem(key, JSON.stringify(data))
  }

  const totalKills = data.bosses.reduce((sum, b) => sum + b.kills, 0)
  const totalWipes = data.bosses.reduce((sum, b) => sum + b.wipes, 0)
  const totalAttempts = data.bosses.reduce((sum, b) => sum + b.attempts, 0)

  return (
    <section className="review guild-progress">
      <h3>Guild Progress · {data.report_code}</h3>
      <p>
        Data from {data.complete_nights_count} of {data.total_nights} saved nights (
        {data.incomplete_nights_excluded} incomplete excluded). {totalAttempts} attempts, {totalKills} kills, {totalWipes} wipes.
      </p>

      {/* Tabs */}
      <div className="review-controls">
        <button
          className={activeTab === 'overview' ? 'active' : ''}
          onClick={() => setActiveTab('overview')}
        >
          Overview
        </button>
        <button
          className={activeTab === 'players' ? 'active' : ''}
          onClick={() => setActiveTab('players')}
        >
          Players
        </button>
        <button
          className={activeTab === 'bosses' ? 'active' : ''}
          onClick={() => setActiveTab('bosses')}
        >
          Bosses
        </button>
        <button
          className={activeTab === 'records' ? 'active' : ''}
          onClick={() => setActiveTab('records')}
        >
          Records
        </button>
        <button
          className={activeTab === 'improvements' ? 'active' : ''}
          onClick={() => setActiveTab('improvements')}
        >
          Improvements
        </button>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <>
          <div className="review-scroll">
            <table>
              <thead>
                <tr>
                  <th>Encounter</th>
                  <th>Attempts</th>
                  <th>Kills</th>
                  <th>Wipes</th>
                  <th>Kill Rate</th>
                  <th>Fastest</th>
                  <th>Avg Time</th>
                </tr>
              </thead>
              <tbody>
                {data.bosses.map((boss) => (
                  <tr key={boss.boss_key}>
                    <td>{boss.boss}</td>
                    <td>{boss.attempts}</td>
                    <td>{boss.kills}</td>
                    <td>{boss.wipes}</td>
                    <td>{boss.kill_rate}%</td>
                    <td>{formatTime(boss.fastest_kill)}</td>
                    <td>{boss.avg_kill_time ? formatTime(boss.avg_kill_time) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h4>Sample Sizes</h4>
          <p>
            {data.sample_sizes.nights_sampled} nights, {data.sample_sizes.total_pulls} pulls,{' '}
            {data.sample_sizes.total_players} players ({data.sample_sizes.pulls_per_player} pulls/player)
          </p>
        </>
      )}

      {/* Players Tab */}
      {activeTab === 'players' && (
        <>
          <h4>Player Survival & Performance</h4>
          <p>Matched by exact name and class. Survival is the share of pulls without a recorded death.</p>
          <div className="review-scroll">
            <table>
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Nights</th>
                  <th>Pulls</th>
                  <th>Survival</th>
                  <th>Deaths</th>
                  <th>Best Time</th>
                </tr>
              </thead>
              <tbody>
                {data.players.map((player, i) => (
                  <tr key={i}>
                    <td>{player.name} · {player.job}</td>
                    <td>{player.nights_attended}</td>
                    <td>{player.pulls_attended}</td>
                    <td>{player.survival_rate !== null ? pct(player.survival_rate, 100) : '—'}</td>
                    <td>{player.deaths}</td>
                    <td>{player.best_overall ? formatTime(player.best_overall) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Per-boss player stats */}
          <h4>Per-Boss Performance</h4>
          <div className="review-scroll">
            <table>
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Boss</th>
                  <th>Attempts</th>
                  <th>Kills</th>
                  <th>Deaths</th>
                  <th>Avg Time</th>
                  <th>Fastest</th>
                </tr>
              </thead>
              <tbody>
                {data.players.flatMap((player, playerIdx) =>
                  player.boss_stats.map((boss, bossIdx) => (
                    <tr key={`${playerIdx}-${bossIdx}`}>
                      <td>{player.name}</td>
                      <td>{boss.boss}</td>
                      <td>{boss.attempts}</td>
                      <td>{boss.kills}</td>
                      <td>{boss.deaths}</td>
                      <td>{boss.avg_time ? formatTime(boss.avg_time) : '—'}</td>
                      <td>{boss.fastest ? formatTime(boss.fastest) : '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Bosses Tab */}
      {activeTab === 'bosses' && (
        <>
          <h4>Boss Progression</h4>
          <p>Same group, zone, boss and difficulty. Kill times are in seconds.</p>
          <div className="review-scroll">
            <table>
              <thead>
                <tr>
                  <th>Boss</th>
                  <th>Attempts</th>
                  <th>Kills</th>
                  <th>Wipes</th>
                  <th>Kill Rate</th>
                  <th>Fastest</th>
                  <th>Avg Time</th>
                </tr>
              </thead>
              <tbody>
                {data.bosses.map((boss) => (
                  <tr key={boss.boss_key}>
                    <td>{boss.boss}</td>
                    <td>{boss.attempts}</td>
                    <td>{boss.kills}</td>
                    <td>{boss.wipes}</td>
                    <td>{boss.kill_rate}%</td>
                    <td>{formatTime(boss.fastest_kill)}</td>
                    <td>{boss.avg_kill_time ? formatTime(boss.avg_kill_time) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Records Tab */}
      {activeTab === 'records' && (
        <>
          <h4>Guild Records</h4>
          <p>Fastest kills and most kills across all saved nights.</p>
          <div className="review-scroll">
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Boss</th>
                  <th>Value</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {data.guild_records.map((record, i) => (
                  <tr key={i}>
                    <td>{record.type.replace('_', ' ')}</td>
                    <td>{record.boss}</td>
                    <td>{record.type === 'fastest_kill' ? formatTime(record.time) : record.count}</td>
                    <td>{record.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Improvements Tab */}
      {activeTab === 'improvements' && (
        <>
          <h4>Most Improved Players</h4>
          <p>Players with the largest survival rate improvement between first and second half of saved nights.</p>
          {data.most_improved.length === 0 ? (
            <p>No players with measurable improvement found.</p>
          ) : (
            <div className="review-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Player</th>
                    <th>Improvement</th>
                    <th>First Half</th>
                    <th>Second Half</th>
                  </tr>
                </thead>
                <tbody>
                  {data.most_improved.map((imp, i) => (
                    <tr key={i}>
                      <td>{imp.name}</td>
                      <td>+{imp.improvement_points}%</td>
                      <td>{pct(imp.first_half_rate, 100)}</td>
                      <td>{pct(imp.second_half_rate, 100)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  )
}

export default function GuildProgressWrapper({night, site, load, updated}: {night: any; site: string; load: (c: string) => Promise<any>; updated: number}) {
  const key = 'logtastiq.nights.v1.' + site
  function read(): SavedNight[] {
    const list = JSON.parse(localStorage.getItem(key) ?? '[]')
    if (!Array.isArray(list) || !list.every(validNight)) throw Error('Unknown data')
    return list
  }
  const [saved, setSaved] = useState<SavedNight[] | null>(() => {
    try { return read() }
    catch { return null }
  })
  const [error, setError] = useState('')

  function validNight(n: SavedNight) {
    return !!n && typeof n.code === 'string' && /^[a-zA-Z0-9]+$/.test(n.code) &&
      typeof n.group === 'string' && typeof n.zone === 'string' &&
      Number.isFinite(Date.parse(n.date)) && Number.isFinite(n.combat) &&
      Array.isArray(n.pulls) && n.pulls.every(p => p &&
        typeof p.boss === 'string' && typeof p.kill === 'boolean' &&
        Number.isFinite(p.duration) && Array.isArray(p.members) &&
        p.members.every(m => m && typeof m.name === 'string' &&
          typeof m.job === 'string' && typeof m.died === 'boolean'))
  }

  const [group, setGroup] = useState(saved?.find(n => n.code === night.code)?.group ?? night.guild ?? 'My raids')
  const [choice, setChoice] = useState('')
  const report = useQuery({queryKey: ['progression', night.code, updated], queryFn: () => load(night.code), staleTime: 60000, retry: false})
  const zone = night.zone ?? 'Unknown zone'
  const current = {code: night.code, zone, group: group.trim(), date: night.start_time, combat: night.duration_ms ? Math.round(100 * (0)) : 0, pulls: []}
  const savedHere = saved?.some(n => n.code === night.code)

  function edit(remove?: string) {
    try {
      const rest = read().filter(n => n.code !== (remove ?? night.code))
      const next = remove ? rest : [...rest, current]
      if (!next.every(validNight)) throw Error('Invalid report')
      localStorage.setItem(key, JSON.stringify(next))
      setSaved(next)
      setError('')
    } catch { setError('Could not update history. Check browser storage and space.') }
  }

  const nights = [...(saved ?? []).filter(n => n.code !== night.code && n.zone === zone && n.group === current.group && night.zone), current]
  const names = [...new Set(nights.flatMap(n => n.pulls.map(p => p.boss)))]
  const boss = names.includes(choice) ? choice : names[0] ?? ''

  return (
    <section className="review guild-progress">
      <h3>Guild Progress · {zone}</h3>
      <p>
        This report is previewed automatically. Saving stores report codes, dates, roster names, classes and pull outcomes on this browser profile.
        Anyone using it can see them. Use the same group name across nights.
      </p>
      <div className="review-controls">
        <label>Group
          <input value={group} maxLength={60} list="saved-teams" onChange={e => setGroup(e.target.value)} />
        </label>
        <datalist id="saved-teams">
          {[...new Set(saved?.map(n => n.group))].map(g => <option key={g}>{g}</option>)}
        </datalist>
        <button disabled={!saved || !current.group || !current.pulls.length || report.isFetching} onClick={() => edit()}>
          {savedHere ? 'Update saved night' : 'Save this night'}
        </button>
        <strong role="status">{saved?.length ?? 0} saved · {site}</strong>
      </div>
      {(!saved || error) && <p role="alert">{error || 'Saved history unavailable. Browser storage is disabled or unreadable.'}</p>}
      {saved?.length && (
        <details>
          <summary>Manage saved nights</summary>
          {saved.map(n => (
            <p key={n.code}>
              <a href={'/reports/' + n.code + '?site=' + site}>{date(n.date)} · {n.group} · {n.zone}</a>{' '}
              <button onClick={() => edit(n.code)}>Remove</button>
            </p>
          ))}
        </details>
      )}
      {report.isError ? <button onClick={() => report.refetch()}>Retry history</button> : report.isLoading ? <p>Reading pulls…</p> : !nights.length ? <p>No completed encounters.</p> : (
        <>
          <div className="review-controls">
            <label>Encounter
              <select value={boss} onChange={e => setChoice(e.target.value)}>
                {names.map(n => <option key={n}>{n}</option>)}
              </select>
            </label>
            <strong>{nights.length} matching nights</strong>
          </div>
          <p>Same group, zone, boss and difficulty. Survival is the share of pulls without a recorded death on the last two attended nights.</p>
          <GuildProgress code={night.code} site={site} savedNights={nights} />
        </>
      )}
    </section>
  )
}
