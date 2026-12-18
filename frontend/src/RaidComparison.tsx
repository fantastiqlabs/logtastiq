import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Activity, BarChart3, Table, ToggleLeft, ToggleRight, Clock, TrendingUp, TrendingDown, Info } from 'lucide-react'
import { Panel, Topic } from './Workspace'
import { formatDuration } from './recap'

type RaidComparisonData = {
  required_bosses: number[]
  matched_sets: Array<{
    boss_set: number[]
    fights: Array<{
      fight_id: number
      encounter_id: number
      name: string
      start_time_ms: number
      end_time_ms: number
      duration_ms: number
      kill: boolean | null
      fight_percentage: number | null
      friendly_players: number[]
    }>
    sample_count: number
  }>
  segment_breakdown: {
    boss: {
      count: number
      min: number | null
      max: number | null
      mean: number | null
      median: number | null
    }
    wipes: {
      count: number
      min: number | null
      max: number | null
      mean: number | null
      median: number | null
    }
    trash: {
      count: number
      min: number | null
      max: number | null
      mean: number | null
      median: number | null
    }
    gap: {
      count: number
      min: number | null
      max: number | null
      mean: number | null
      median: number | null
    }
  }
  sample_sizes: {
    boss: number
    wipes: number
    trash: number
    gap: number
  }
}

async function fetchRaidComparison(code: string, excludeIncomplete: boolean): Promise<RaidComparisonData> {
  const url = new URL(window.location.href)
  const site = url.searchParams.get('site') === 'fresh' ? 'fresh' : 'forever'
  const response = await fetch(`/api/reports/${encodeURIComponent(code)}/raid-comparison?exclude_incomplete=${excludeIncomplete}&site=${site}`)
  if (!response.ok) throw new Error('Could not load raid comparison data')
  return response.json()
}

export function RaidComparison({ code }: { code: string }) {
  const [excludeIncomplete, setExcludeIncomplete] = useState(false)
  
  const query = useQuery({
    queryKey: ['raid-comparison', code, excludeIncomplete],
    queryFn: () => fetchRaidComparison(code, excludeIncomplete),
    retry: false,
  })

  const segmentData = useMemo(() => {
    if (!query.data) return null
    return query.data.segment_breakdown
  }, [query.data])

  const sampleSizes = useMemo(() => {
    if (!query.data) return null
    return query.data.sample_sizes
  }, [query.data])

  const matchedSets = useMemo(() => {
    if (!query.data) return []
    return query.data.matched_sets
  }, [query.data])

  if (query.isLoading) {
    return <div className="loading-panel"><Activity className="spin" size={18} /> LOADING RAID COMPARISON DATA</div>
  }

  if (query.isError) {
    return <div className="inline-error">Raid comparison unavailable: {query.error.message}</div>
  }

  if (!query.data) {
    return <p>No raid comparison data available.</p>
  }

  const formatTime = (seconds: number | null) => {
    if (seconds === null) return '—'
    return formatDuration(Math.round(seconds * 1000))
  }

  const formatPercent = (value: number | null) => {
    if (value === null) return '—'
    return `${value.toFixed(1)}%`
  }

  const renderDistribution = (label: string, data: RaidComparisonData['segment_breakdown'][keyof RaidComparisonData], segment: keyof RaidComparisonData['sample_sizes']) => {
    const sampleCount = sampleSizes?.[segment] ?? 0
    return (
      <article className="comparison-card" key={segment}>
        <header>
          <strong>{label}</strong>
          <span>{sampleCount} samples</span>
        </header>
        <div className="comparison-stats">
          <div className="stat-item">
            <span className="stat-label">Mean</span>
            <span className="stat-value">{formatTime(data.mean)}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Median</span>
            <span className="stat-value">{formatTime(data.median)}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Min</span>
            <span className="stat-value">{formatTime(data.min)}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Max</span>
            <span className="stat-value">{formatTime(data.max)}</span>
          </div>
        </div>
      </article>
    )
  }

  return (
    <Panel active={true} show="raid-comparison">
      <div className="comparison-header">
        <div className="comparison-title">
          <Activity size={18} />
          <h2>Raid Timing Comparison</h2>
        </div>
        <div className="comparison-controls">
          <label className="toggle-control">
            <input
              type="checkbox"
              checked={excludeIncomplete}
              onChange={(e) => setExcludeIncomplete(e.target.checked)}
            />
            <span className="toggle-label">
              {excludeIncomplete ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
              Exclude incomplete logs
            </span>
          </label>
        </div>
      </div>

      <p className="comparison-note">
        Compare whole-raid timings across matched confirmed clears with identical required boss sets and complete trash records.
        Segment breakdowns show boss kills, wipes, trash, and gaps (travel/breaks).
      </p>

      <section className="comparison-summary" aria-label="Segment breakdown">
        <div className="comparison-grid">
          {segmentData && renderDistribution('Boss Kills', segmentData.boss, 'boss')}
          {segmentData && renderDistribution('Wipes', segmentData.wipes, 'wipes')}
          {segmentData && renderDistribution('Trash', segmentData.trash, 'trash')}
          {segmentData && renderDistribution('Gaps', segmentData.gap, 'gap')}
        </div>
      </section>

      <section className="comparison-table-section" aria-label="Matched raid sets">
        <div className="section-heading">
          <div>
            <span className="step">01</span>
            <h3>Matched Raid Sets</h3>
          </div>
          <span>{matchedSets.length} matched set{matchedSets.length !== 1 && 's'}</span>
        </div>

        {matchedSets.length === 0 ? (
          <p className="comparison-empty">No matched raid sets found with the current filters.</p>
        ) : (
          <div className="comparison-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Raid Set</th>
                  <th>Required Bosses</th>
                  <th>Sample Size</th>
                  <th>Avg Duration</th>
                  <th>Min Duration</th>
                  <th>Max Duration</th>
                </tr>
              </thead>
              <tbody>
                {matchedSets.map((set, index) => {
                  const durations = set.fights.map(f => f.duration_ms / 1000)
                  const avgDuration = durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : null
                  const minDuration = durations.length ? Math.min(...durations) : null
                  const maxDuration = durations.length ? Math.max(...durations) : null

                  return (
                    <tr key={index}>
                      <td>
                        <strong>Raid Set #{index + 1}</strong>
                        <br />
                        <small>{set.fights.length} fight{set.fights.length !== 1 && 's'}</small>
                      </td>
                      <td>
                        {set.boss_set.map(bossId => `#${bossId}`).join(', ')}
                      </td>
                      <td>{set.sample_count}</td>
                      <td>{formatTime(avgDuration)}</td>
                      <td>{formatTime(minDuration)}</td>
                      <td>{formatTime(maxDuration)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="comparison-distributions" aria-label="Distribution summaries">
        <div className="section-heading">
          <div>
            <span className="step">02</span>
            <h3>Segment Distribution Summary</h3>
          </div>
          <span>Time in seconds</span>
        </div>

        <div className="distribution-grid">
          {segmentData && (
            <>
              <article className="distribution-card">
                <header>
                  <Clock size={16} />
                  <strong>Boss Kills</strong>
                </header>
                <div className="distribution-values">
                  <span className="value-item">
                    <span className="label">Mean</span>
                    <span className="value">{formatTime(segmentData.boss.mean)}</span>
                  </span>
                  <span className="value-item">
                    <span className="label">Median</span>
                    <span className="value">{formatTime(segmentData.boss.median)}</span>
                  </span>
                  <span className="value-item">
                    <span className="label">Range</span>
                    <span className="value">
                      {formatTime(segmentData.boss.min)} — {formatTime(segmentData.boss.max)}
                    </span>
                  </span>
                </div>
                <small className="distribution-note">
                  {segmentData.boss.count} samples from matched raid sets
                </small>
              </article>

              <article className="distribution-card">
                <header>
                  <TrendingDown size={16} />
                  <strong>Wipes</strong>
                </header>
                <div className="distribution-values">
                  <span className="value-item">
                    <span className="label">Mean</span>
                    <span className="value">{formatTime(segmentData.wipes.mean)}</span>
                  </span>
                  <span className="value-item">
                    <span className="label">Median</span>
                    <span className="value">{formatTime(segmentData.wipes.median)}</span>
                  </span>
                  <span className="value-item">
                    <span className="label">Range</span>
                    <span className="value">
                      {formatTime(segmentData.wipes.min)} — {formatTime(segmentData.wipes.max)}
                    </span>
                  </span>
                </div>
                <small className="distribution-note">
                  {segmentData.wipes.count} samples from matched raid sets
                </small>
              </article>

              <article className="distribution-card">
                <header>
                  <Activity size={16} />
                  <strong>Trash</strong>
                </header>
                <div className="distribution-values">
                  <span className="value-item">
                    <span className="label">Mean</span>
                    <span className="value">{formatTime(segmentData.trash.mean)}</span>
                  </span>
                  <span className="value-item">
                    <span className="label">Median</span>
                    <span className="value">{formatTime(segmentData.trash.median)}</span>
                  </span>
                  <span className="value-item">
                    <span className="label">Range</span>
                    <span className="value">
                      {formatTime(segmentData.trash.min)} — {formatTime(segmentData.trash.max)}
                    </span>
                  </span>
                </div>
                <small className="distribution-note">
                  {segmentData.trash.count} samples from matched raid sets
                </small>
              </article>

              <article className="distribution-card">
                <header>
                  <TrendingUp size={16} />
                  <strong>Gaps</strong>
                </header>
                <div className="distribution-values">
                  <span className="value-item">
                    <span className="label">Mean</span>
                    <span className="value">{formatTime(segmentData.gap.mean)}</span>
                  </span>
                  <span className="value-item">
                    <span className="label">Median</span>
                    <span className="value">{formatTime(segmentData.gap.median)}</span>
                  </span>
                  <span className="value-item">
                    <span className="label">Range</span>
                    <span className="value">
                      {formatTime(segmentData.gap.min)} — {formatTime(segmentData.gap.max)}
                    </span>
                  </span>
                </div>
                <small className="distribution-note">
                  {segmentData.gap.count} samples from matched raid sets
                </small>
              </article>
            </>
          )}
        </div>
      </section>
    </Panel>
  )
}
