import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, ChevronDown, ChevronUp, AlertCircle, Lightbulb } from 'lucide-react'

type HomeworkItem = {
  type: string
  player_id: string
  player_name: string
  timestamp?: number
  ability?: string
  count?: number
  severity?: string
  cast_count?: number
  buff_name?: string
  uptime_percent?: number
  task?: string
  source?: string
}

type BossHomework = {
  boss_name: string
  encounter_id: number
  observed_findings: HomeworkItem[]
  guide_suggestions: HomeworkItem[]
}

type Props = {
  code: string
  fight: number
  site: string
}

export function BossHomework({ code, fight, site }: Props) {
  const [expanded, setExpanded] = useState(true)
  const [completed, setCompleted] = useState<Set<string>>(new Set())

  const url = `/api/reports/${code}/fights/${fight}/boss-homework?site=${site}`

  const query = useQuery({
    queryKey: ['boss-homework', code, fight, site],
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      const res = await fetch(url, { signal })
      if (!res.ok) throw Error('Boss homework unavailable')
      return res.json()
    },
    staleTime: 60000,
    refetchOnWindowFocus: false,
  })

  const data = query.data as BossHomework | undefined

  if (query.isError) {
    return (
      <details open={expanded} className="review boss-homework" onToggle={(e) => setExpanded(e.currentTarget.open)}>
        <summary>Boss Homework</summary>
        <p>Homework unavailable. <button onClick={() => query.refetch()}>Retry</button></p>
      </details>
    )
  }

  if (query.isLoading || !data) {
    return (
      <details open={expanded} className="review boss-homework" onToggle={(e) => setExpanded(e.currentTarget.open)}>
        <summary>Boss Homework</summary>
        <p>Loading homework…</p>
      </details>
    )
  }

  const toggleComplete = (key: string) => {
    const newCompleted = new Set(completed)
    if (newCompleted.has(key)) {
      newCompleted.delete(key)
    } else {
      newCompleted.add(key)
    }
    setCompleted(newCompleted)
  }

  const renderHomeworkItem = (item: HomeworkItem, index: number) => {
    const key = `${item.type}-${item.player_id}-${index}`
    const isComplete = completed.has(key)

    if (item.type === 'death') {
      return (
        <div key={key} className={`homework-item ${isComplete ? 'completed' : ''}`}>
          <div className="homework-header">
            <button
              className="homework-toggle"
              onClick={() => toggleComplete(key)}
              aria-label={isComplete ? 'Mark as incomplete' : 'Mark as complete'}
            >
              {isComplete ? <Check size={16} /> : <div className="homework-checkbox" />}
            </button>
            <div className="homework-content">
              <strong>{item.player_name}</strong> died {item.count} time{item.count !== 1 ? 's' : ''} to {item.ability || 'unknown ability'}
              {item.timestamp && <span className="homework-timestamp"> at {formatTimestamp(item.timestamp)}</span>}
            </div>
            <span className={`homework-severity severity-${item.severity || 'low'}`}>
              {item.severity === 'high' ? 'High' : item.severity === 'medium' ? 'Medium' : 'Low'}
            </span>
          </div>
        </div>
      )
    }

    if (item.type === 'low_cast_activity') {
      return (
        <div key={key} className={`homework-item ${isComplete ? 'completed' : ''}`}>
          <div className="homework-header">
            <button
              className="homework-toggle"
              onClick={() => toggleComplete(key)}
              aria-label={isComplete ? 'Mark as incomplete' : 'Mark as complete'}
            >
              {isComplete ? <Check size={16} /> : <div className="homework-checkbox" />}
            </button>
            <div className="homework-content">
              <strong>{item.player_name}</strong> has low cast activity ({item.cast_count || 0} casts)
            </div>
            <span className="homework-severity severity-low">Low</span>
          </div>
        </div>
      )
    }

    if (item.type === 'low_buff_uptime') {
      return (
        <div key={key} className={`homework-item ${isComplete ? 'completed' : ''}`}>
          <div className="homework-header">
            <button
              className="homework-toggle"
              onClick={() => toggleComplete(key)}
              aria-label={isComplete ? 'Mark as incomplete' : 'Mark as complete'}
            >
              {isComplete ? <Check size={16} /> : <div className="homework-checkbox" />}
            </button>
            <div className="homework-content">
              <strong>{item.player_name}</strong> has low {item.buff_name || 'buff'} uptime ({item.uptime_percent || 0}%)
            </div>
            <span className="homework-severity severity-medium">Medium</span>
          </div>
        </div>
      )
    }

    if (item.type === 'guide_suggestion') {
      return (
        <div key={key} className={`homework-item ${isComplete ? 'completed' : ''}`}>
          <div className="homework-header">
            <button
              className="homework-toggle"
              onClick={() => toggleComplete(key)}
              aria-label={isComplete ? 'Mark as incomplete' : 'Mark as complete'}
            >
              {isComplete ? <Check size={16} /> : <div className="homework-checkbox" />}
            </button>
            <div className="homework-content">
              <Lightbulb size={16} className="homework-icon" />
              <span>{item.task}</span>
            </div>
            <span className="homework-source">{item.source}</span>
          </div>
        </div>
      )
    }

    return null
  }

  const hasFindings = data.observed_findings.length > 0
  const hasSuggestions = data.guide_suggestions.length > 0

  return (
    <details open={expanded} className="review boss-homework" onToggle={(e) => setExpanded(e.currentTarget.open)}>
      <summary>
        Boss Homework
        {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </summary>

      <div className="homework-section">
        <h4>
          <AlertCircle size={16} /> Observed Findings
          <span className="homework-count">{data.observed_findings.length} items</span>
        </h4>

        {hasFindings ? (
          <div className="homework-list">
            {data.observed_findings.map(renderHomeworkItem)}
          </div>
        ) : (
          <p className="homework-placeholder">No recent deaths, low cast activity, or buff issues recorded for this pull.</p>
        )}
      </div>

      <div className="homework-section">
        <h4>
          <Lightbulb size={16} /> Guide Suggestions
          <span className="homework-count">{data.guide_suggestions.length} items</span>
        </h4>

        {hasSuggestions ? (
          <div className="homework-list">
            {data.guide_suggestions.map(renderHomeworkItem)}
          </div>
        ) : (
          <p className="homework-placeholder">No specific guide suggestions available for {data.boss_name || 'this encounter'}.</p>
        )}
      </div>

      <div className="homework-footer">
        <p>Mark items complete as you review them. Progress is saved locally for this session.</p>
        <p className="homework-summary">
          {completed.size} of {data.observed_findings.length + data.guide_suggestions.length} items complete
        </p>
      </div>
    </details>
  )
}

function formatTimestamp(timestamp: number): string {
  const seconds = Math.floor(timestamp / 1000)
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`
}
