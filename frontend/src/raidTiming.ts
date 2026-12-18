import { efficiency, type Night } from './efficiency.ts';

type TimingRow = {
  code: string;
  complete: boolean;
  kills: number;
  wipes: number;
  trash: number;
  gaps: number;
  total: number;
};

function bossKey(f: { encounter_id: number; difficulty?: number|null }) {
  return `${f.encounter_id}:${f.difficulty ?? 0}`;
}

export function timingRow(night: Night): TimingRow | null {
  const eff = efficiency(night);

  // Validate: positive duration, no overlap, all fights valid
  if (!Number.isFinite(night.duration_ms) || !night.zone || night.duration_ms <= 0 || eff.overlap) return null;

  for (const f of night.fights) {
    if (!Number.isFinite(f.start_time_ms) || !Number.isFinite(f.end_time_ms) || f.start_time_ms < 0 || f.end_time_ms < 0 ||
        f.end_time_ms <= f.start_time_ms ||
        f.end_time_ms > night.duration_ms) return null;
  }

  // Get boss fights and validate
  const bossFights = night.fights.filter(f => f.encounter_id > 0);
  if (bossFights.length === 0) return null;

  // Reject unknown outcomes and missing difficulty
  for (const f of bossFights) {
    if (typeof f.kill !== "boolean" || f.difficulty == null) return null;
  }

  // All bosses must have a confirmed kill (no wipe-only clears)
  const killBosses = new Set(bossFights.filter(f => f.kill === true).map(bossKey));
  const allBosses = new Set(bossFights.map(bossKey));
  if (killBosses.size !== allBosses.size) return null;

  // Complete if trash fights present
  const complete = eff.trash > 0;

  return {
    code: night.code,
    complete,
    kills: eff.boss - eff.wipes,
    wipes: eff.wipes,
    trash: eff.trash,
    gaps: eff.downtime,
    total: eff.total
  };
}

export function timingRows(
  current: Night,
  others: Night[],
  excludeIncomplete: boolean
): TimingRow[] {
  const currentRow = timingRow(current);
  if (!currentRow) return [];

  const currentBossKeys = new Set(
    current.fights.filter(f => f.encounter_id > 0).map(bossKey)
  );

  const seen = new Set<string>();
  const rows: TimingRow[] = [];

  for (const night of others) {
    if (night.code === current.code || seen.has(night.code)) continue;
    if (night.zone !== current.zone || !night.zone) continue;

    const row = timingRow(night);
    if (!row) continue;

    const nightBossKeys = new Set(
      night.fights.filter(f => f.encounter_id > 0).map(bossKey)
    );
    if (nightBossKeys.size !== currentBossKeys.size) continue;
    if ([...currentBossKeys].some(key => !nightBossKeys.has(key))) continue;

    if (excludeIncomplete && !row.complete) continue;
    seen.add(night.code);
    rows.push(row);
  }

  return rows;
}
