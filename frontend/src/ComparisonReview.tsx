import { useState, useMemo, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Play, Pause, RotateCcw, AlertCircle } from 'lucide-react'
import { stamp } from './progression'
import { type Playback } from './support'
import { LogLink } from './LogLink'
import { foreverFight } from './forever-raids'
import { type Attempt } from './progression'

type Props = {
  code: string
  site: string
  pulls: Attempt[]
  load: (code: string) => Promise<Attempt[]>
}

type ComparisonData = {
  pull1: Attempt
  pull2: Attempt
  data1: Playback
  data2: Playback
}

export function ComparisonReview({ code, site, pulls, load }: Props) {
  const [selectedPulls, setSelectedPulls] = useState<{ p1: number | null; p2: number | null }>({ p1: null, p2: null })
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)

  // Get pulls for comparison (same boss/difficulty)
  const comparablePulls = useMemo(() => {
    if (!pulls || pulls.length < 2) return []
    
    // Group by boss and difficulty
    const groups = new Map<string, Attempt[]>()
    for (const pull of pulls) {
      if (!pull.kill) continue // Only compare kills for now
      const key = `${pull.boss}-${pull.difficulty}`
      if (!groups.has(key)) {
        groups.set(key, [])
      }
      groups.get(key)!.push(pull)
    }
    
    // Return groups with at least 2 pulls
    const result: { boss: string; difficulty: number | null; pulls: Attempt[] }[] = []
    for (const [key, groupPulls] of groups) {
      const [boss, difficulty] = key.split('-')
      if (groupPulls.length >= 2) {
        result.push({
          boss: parseInt(boss),
          difficulty: parseInt(difficulty) || null,
          pulls: groupPulls
        })
      }
    }
    return result
  }, [pulls])

  // Fetch comparison data
  const comparison = useQuery<ComparisonData>({
    queryKey: ['comparison', site, code, selectedPulls.p1, selectedPulls.p2],
    enabled: !!selectedPulls.p1 && !!selectedPulls.p2 && selectedPulls.p1 !== selectedPulls.p2,
    queryFn: async ({ signal }) => {
      const pull1 = pulls.find(p => p.id === selectedPulls.p1)!
      const pull2 = pulls.find(p => p.id === selectedPulls.p2)!
      
      const [data1, data2] = await Promise.all([
        fetch(`/api/reports/${code}/fights/${pull1.id}/class-review?replay=true&site=${site}`, { signal }).then(r => r.json()),
        fetch(`/api/reports/${code}/fights/${pull2.id}/class-review?replay=true&site=${site}`, { signal }).then(r => r.json())
      ])
      
      return { pull1, pull2, data1, data2 }
    },
    retry: false,
    staleTime: 60000,
    refetchOnWindowFocus: false
  })

  // Playback control
  useEffect(() => {
    if (!playing) return
    const minDuration = Math.min(comparison.data?.pull1.duration || 0, comparison.data?.pull2.duration || 0)
    const timer = setInterval(() => {
      setAt(t => {
        const next = t + speed * 200
        return next >= minDuration ? minDuration : next
      })
    }, 200)
    return () => clearInterval(timer)
  }, [playing, speed, comparison.data])

  // Reset when pulls change
  useEffect(() => {
    if (selectedPulls.p1 === null || selectedPulls.p2 === null) {
      setAt(0)
      setPlaying(false)
    }
  }, [selectedPulls.p1, selectedPulls.p2])

  const handleSelectPull = (which: 'p1' | 'p2', id: number) => {
    setSelectedPulls(prev => {
      if (which === 'p1') {
        return { p1: id, p2: prev.p2 === id ? null : prev.p2 }
      } else {
        return { p1: prev.p1 === id ? null : prev.p1, p2: id }
      }
    })
  }

  const handleSeek = (t: number) => {
    setPlaying(false)
    setAt(Math.max(0, Math.min(
      comparison.data?.pull1.duration || 0,
      comparison.data?.pull2.duration || 0,
      t
    )))
  }

  const minDuration = comparison.data ? Math.min(comparison.data.pull1.duration, comparison.data.pull2.duration) : 0
  const maxDuration = comparison.data ? Math.max(comparison.data.pull1.duration, comparison.data.pull2.duration) : 0

  // Calculate differences
  const differences = useMemo(() => {
    if (!comparison.data) return null
    
    const { data1, data2, pull1, pull2 } = comparison.data
    const duration = Math.min(pull1.duration, pull2.duration)
    const at1 = Math.min(at, pull1.duration)
    const at2 = Math.min(at, pull2.duration)
    
    const diffs: { type: string; at: number; p1?: any; p2?: any; label: string }[] = []
    
    // Compare deaths around current time
    const deaths1 = data1.events.filter(e => e[1] === 'death')
    const deaths2 = data2.events.filter(e => e[1] === 'death')
    
    for (const d1 of deaths1) {
      const time1 = d1[0]
      if (Math.abs(time1 - at1) <= 2000) {
        const matchingDeath = deaths2.find(d2 => Math.abs(d2[0] - at2) <= 2000)
        if (!matchingDeath) {
          diffs.push({
            type: 'death',
            at: time1,
            p1: d1,
            label: `Death at ${stamp(time1)} (only in pull 1)`
          })
        }
      }
    }
    
    for (const d2 of deaths2) {
      const time2 = d2[0]
      if (Math.abs(time2 - at2) <= 2000) {
        const matchingDeath = deaths1.find(d1 => Math.abs(d1[0] - at1) <= 2000)
        if (!matchingDeath) {
          diffs.push({
            type: 'death',
            at: time2,
            p2: d2,
            label: `Death at ${stamp(time2)} (only in pull 2)`
          })
        }
      }
    }
    
    // Compare casts around current time
    const casts1 = data1.events.filter(e => e[1] === 'cast')
    const casts2 = data2.events.filter(e => e[1] === 'cast')
    
    for (const c1 of casts1) {
      const time1 = c1[0]
      if (Math.abs(time1 - at1) <= 3000) {
        const matchingCast = casts2.find(c2 => Math.abs(c2[0] - at2) <= 3000)
        if (!matchingCast) {
          diffs.push({
            type: 'cast',
            at: time1,
            p1: c1,
            label: `Cast at ${stamp(time1)} (only in pull 1)`
          })
        }
      }
    }
    
    for (const c2 of casts2) {
      const time2 = c2[0]
      if (Math.abs(time2 - at2) <= 3000) {
        const matchingCast = casts1.find(c1 => Math.abs(c1[0] - at1) <= 3000)
        if (!matchingCast) {
          diffs.push({
            type: 'cast',
            at: time2,
            p2: c2,
            label: `Cast at ${stamp(time2)} (only in pull 2)`
          })
        }
      }
    }
    
    // Compare damage spikes (incoming damage windows)
    const incoming1 = (data1.events.filter(e => e[1] === 'damage') as any[])
      .reduce((acc: Record<number, number>, e: any) => {
        const bucket = Math.floor(e[0] / 3000) * 3000
        acc[bucket] = (acc[bucket] || 0) + (e[4] || 0)
        return acc
      }, {})
    
    const incoming2 = (data2.events.filter(e => e[1] === 'damage') as any[])
      .reduce((acc: Record<number, number>, e: any) => {
        const bucket = Math.floor(e[0] / 3000) * 3000
        acc[bucket] = (acc[bucket] || 0) + (e[4] || 0)
        return acc
      }, {})
    
    const bucket1 = Math.floor(at1 / 3000) * 3000
    const bucket2 = Math.floor(at2 / 3000) * 3000
    
    if (incoming1[bucket1] && incoming2[bucket2]) {
      const ratio = incoming1[bucket1] / incoming2[bucket2]
      if (ratio > 1.5 || ratio < 0.67) {
        diffs.push({
          type: 'damage',
          at: Math.min(bucket1, bucket2),
          p1: incoming1[bucket1],
          p2: incoming2[bucket2],
          label: `Damage spike: Pull 1 ${incoming1[bucket1]} vs Pull 2 ${incoming2[bucket2]}`
        })
      }
    }
    
    return diffs.sort((a, b) => a.at - b.at)
  }, [comparison.data, at])

  // Coverage gaps
  const coverageGaps = useMemo(() => {
    if (!comparison.data) return null
    
    const gaps: { pull: number; at: number; duration: number; reason: string }[] = []
    const { pull1, pull2, data1, data2 } = comparison.data
    
    // Check for incomplete streams
    if (data1.incomplete.length > 0) {
      gaps.push({
        pull: pull1.id,
        at: 0,
        duration: pull1.duration,
        reason: `Incomplete streams: ${data1.incomplete.join(', ')}`
      })
    }
    if (data2.incomplete.length > 0) {
      gaps.push({
        pull: pull2.id,
        at: 0,
        duration: pull2.duration,
        reason: `Incomplete streams: ${data2.incomplete.join(', ')}`
      })
    }
    
    return gaps
  }, [comparison.data])

  return (
    <section className="review comparison">
      <h3>Side-by-side pull comparison</h3>
      
      {/* Pull selection */}
      <div className="comparison-selectors">
        <div className="comparison-selector">
          <label>Pull 1</label>
          <select
            value={selectedPulls.p1 ?? ''}
            onChange={e => handleSelectPull('p1', parseInt(e.target.value))}
          >
            <option value="">Select pull</option>
            {comparablePulls.flatMap(g => g.pulls).map(pull => (
              <option key={pull.id} value={pull.id}>
                #{pull.id} · {stamp(pull.duration)} · {pull.kill ? 'Kill' : 'Wipe'}
              </option>
            ))}
          </select>
        </div>
        <div className="comparison-selector">
          <label>Pull 2</label>
          <select
            value={selectedPulls.p2 ?? ''}
            onChange={e => handleSelectPull('p2', parseInt(e.target.value))}
          >
            <option value="">Select pull</option>
            {comparablePulls.flatMap(g => g.pulls).map(pull => (
              <option key={pull.id} value={pull.id}>
                #{pull.id} · {stamp(pull.duration)} · {pull.kill ? 'Kill' : 'Wipe'}
              </option>
            ))}
          </select>
        </div>
      </div>

      {comparison.data && (
        <>
          {/* Pull info */}
          <div className="comparison-info">
            <div className="comparison-pull-info">
              <strong>Pull 1</strong>
              <p>#{comparison.data.pull1.id} · {stamp(comparison.data.pull1.duration)}</p>
              <LogLink site={site} code={code} label={`View on Warcraft Logs ↗`} />
            </div>
            <div className="comparison-pull-info">
              <strong>Pull 2</strong>
              <p>#{comparison.data.pull2.id} · {stamp(comparison.data.pull2.duration)}</p>
              <LogLink site={site} code={code} label={`View on Warcraft Logs ↗`} />
            </div>
          </div>

          {/* Playback controls */}
          <div className="comparison-playback">
            <div className="transport">
              <button onClick={() => setPlaying(!playing)}>
                {playing ? <Pause size={16} /> : <Play size={16} />}
                {playing ? 'Pause' : 'Play'}
              </button>
              <button aria-label="Restart" onClick={() => handleSeek(0)}>
                <RotateCcw size={16} />
              </button>
              <strong>{stamp(at)} / {stamp(minDuration)}</strong>
              <select aria-label="Replay speed" value={speed} onChange={e => setSpeed(+e.target.value)}>
                {[.5, 1, 2, 4, 8].map(v => (
                  <option key={v} value={v}>{v}×</option>
                ))}
              </select>
            </div>
            <input
              aria-label="Replay position"
              type="range"
              min={0}
              max={minDuration}
              step="any"
              value={at}
              onChange={e => handleSeek(+e.target.value)}
            />
            {maxDuration > minDuration && (
              <p className="comparison-freeze-warning">
                ⚠️ View freezes at {stamp(minDuration)} (shorter pull end)
              </p>
            )}
          </div>

          {/* Side-by-side replay */}
          <div className="comparison-replay">
            <div className="comparison-column">
              <h4>Pull 1</h4>
              <ComparisonPlayer
                data={comparison.data.data1}
                pull={comparison.data.pull1}
                at={Math.min(at, comparison.data.pull1.duration)}
                label="Pull 1"
              />
            </div>
            <div className="comparison-column">
              <h4>Pull 2</h4>
              <ComparisonPlayer
                data={comparison.data.data2}
                pull={comparison.data.pull2}
                at={Math.min(at, comparison.data.pull2.duration)}
                label="Pull 2"
              />
            </div>
          </div>

          {/* Differences highlight */}
          {differences && differences.length > 0 && (
            <div className="comparison-differences">
              <h4>Differences</h4>
              <div className="comparison-diff-list">
                {differences.map((diff, i) => (
                  <div key={i} className={`comparison-diff comparison-diff-${diff.type}`}>
                    <span className="diff-time">{stamp(diff.at)}</span>
                    <span className="diff-label">{diff.label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Coverage gaps */}
          {coverageGaps && coverageGaps.length > 0 && (
            <div className="comparison-gaps">
              <h4>Coverage gaps</h4>
              <div className="comparison-gap-list">
                {coverageGaps.map((gap, i) => (
                  <div key={i} className="comparison-gap">
                    <AlertCircle size={16} />
                    <span>
                      Pull #{gap.pull}: {gap.reason}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {comparison.isFetching && !comparison.data && (
        <p role="status">Loading comparison data…</p>
      )}
      {comparison.isError && (
        <p role="alert">Failed to load comparison: {comparison.error.message}</p>
      )}
    </section>
  )
}

type ComparisonPlayerProps = {
  data: Playback
  pull: Attempt
  at: number
  label: string
}

function ComparisonPlayer({ data, pull, at, label }: ComparisonPlayerProps) {
  const events = useMemo(() => {
    return data.events
      .filter(e => e[0] <= at)
      .map(e => ({
        at: e[0],
        kind: e[1],
        source: e[2],
        target: e[3],
        targetName: e[4],
        name: e[5]
      }))
      .sort((a, b) => b.at - a.at)
      .slice(0, 10)
  }, [data, at])

  return (
    <div className="comparison-player">
      <p>Current time: {stamp(at)}</p>
      <details>
        <summary>Recent events</summary>
        <div className="comparison-events">
          {events.length > 0 ? (
            events.map((e, i) => (
              <div key={i} className={`comparison-event comparison-event-${e.kind}`}>
                <span className="event-time">{stamp(e.at)}</span>
                <span className="event-kind">{e.kind}</span>
                <span className="event-name">{e.name}</span>
              </div>
            ))
          ) : (
            <p>No events yet</p>
          )}
        </div>
      </details>
    </div>
  )
}
