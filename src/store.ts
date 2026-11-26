export interface Session { date: string; mode: string; level: number; score: number; detail: string }
export interface Profile { name: string; xp: number; levels: Record<string, number>; sessions: Session[]; cam?: boolean }

const KEY = 'rehabquest-v1'
const fresh = (): Profile => ({ name: 'Player', xp: 0, levels: {}, sessions: [] })

export function load(): Profile {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...fresh(), ...JSON.parse(raw) }
  } catch { /* ignore */ }
  return fresh()
}

export function save(p: Profile): void {
  try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* ignore */ }
}

export function reset(): Profile {
  try { localStorage.removeItem(KEY) } catch { /* ignore */ }
  return fresh()
}
