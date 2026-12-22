import type { Difficulty, Task } from './types'

export interface RoundRequest {
  pool: readonly Task[]
  count: number
  /** Previously seen task IDs (oldest → newest). Prefer unseen; on exhaustion reuse LRU (oldest first). */
  recentIds: readonly string[]
  preferred: ReadonlySet<number>
  rng: () => number
  varyArea?: boolean
  /** Target difficulty shares for the round. Defaults to ~30/45/25. */
  difficultyMix?: Readonly<Record<Difficulty, number>>
}

const DEFAULT_MIX: Record<Difficulty, number> = { 1: 0.3, 2: 0.45, 3: 0.25 }

export function buildRound(request: RoundRequest): Task[] {
  const mix = request.difficultyMix ?? DEFAULT_MIX
  const targets = difficultyTargets(request.count, mix)
  const historyOrder = request.recentIds
  const historyRank = new Map(historyOrder.map((id, index) => [id, index]))
  const picked: Task[] = []
  const used = new Set<string>()
  let lastType = ''
  let lastTypeCount = 0
  let lastArea = ''
  let lastKey = ''
  let lastKeyCount = 0
  const familyStreak = new Map<string, { key: string; count: number }>()

  while (picked.length < request.count && used.size < request.pool.length) {
    const needed = neededDifficulty(picked, targets)
    const fresh = request.pool.filter((item) => !used.has(item.id))
    if (fresh.length === 0) break

    const typeSafe = fresh.filter((item) => {
      if (item.type !== lastType) return true
      return lastTypeCount < 2
    })
    const typePool = typeSafe.length > 0 ? typeSafe : fresh

    const areaSafe = request.varyArea
      ? typePool.filter((item) => item.area !== lastArea)
      : typePool
    const base = areaSafe.length > 0 ? areaSafe : typePool

    const unseen = base.filter((item) => !historyRank.has(item.id))
    const source = unseen.length > 0
      ? unseen
      : [...base].sort((a, b) => (historyRank.get(a.id) ?? -1) - (historyRank.get(b.id) ?? -1))

    const leveled = needed
      ? source.filter((item) => item.difficulty === needed)
      : source.filter((item) => request.preferred.has(item.difficulty))
    const bucket = leveled.length > 0 ? leveled : source
    const keySafe = lastKeyCount >= 2 ? bucket.filter((item) => answerKey(item) !== lastKey) : bucket
    const wider = lastKeyCount >= 2 ? source.filter((item) => answerKey(item) !== lastKey) : source
    const keyed = keySafe.length > 0 ? keySafe : wider.length > 0 ? wider : bucket
    const familySafe = keyed.filter((item) => familyAllows(item, familyStreak))
    const poolForPick = familySafe.length > 0 ? familySafe : keyed
    const index = Math.floor(request.rng() * poolForPick.length)
    let next = poolForPick[index]
    if (!next) break
    next = rebalance(next, poolForPick, picked, request.rng)
    picked.push(next)
    used.add(next.id)
    if (next.type === lastType) lastTypeCount += 1
    else {
      lastType = next.type
      lastTypeCount = 1
    }
    const key = answerKey(next)
    if (key && key === lastKey) lastKeyCount += 1
    else {
      lastKey = key ?? ''
      lastKeyCount = key ? 1 : 0
    }
    const family = answerFamily(next)
    if (family && key) {
      const previous = familyStreak.get(family)
      familyStreak.set(family, previous?.key === key ? { key, count: previous.count + 1 } : { key, count: 1 })
    }
    lastArea = next.area
  }
  return picked
}

function familyAllows(task: Task, familyStreak: Map<string, { key: string; count: number }>): boolean {
  const family = answerFamily(task)
  const key = answerKey(task)
  if (!family || !key) return true
  const previous = familyStreak.get(family)
  return !(previous && previous.key === key && previous.count >= 2)
}

function rebalance(next: Task, pool: readonly Task[], picked: readonly Task[], rng: () => number): Task {
  const group = pool.filter((item) => item.type === next.type)
  const keyOf = next.type === 'noun-kind'
    ? nounSolution
    : next.type === 'adj-degree'
      ? degreeSolution
      : next.type === 'verb-form'
        ? formPerson
        : next.type === 'voice-tense'
          ? voiceTenseSolution
          : null
  if (!keyOf || group.length === 0) return next
  const scarce = preferScarce(group, picked, keyOf)
  return scarce[Math.floor(rng() * scarce.length)] ?? next
}

function preferScarce(
  pool: readonly Task[],
  picked: readonly Task[],
  keyOf: (task: Task) => string | null,
): Task[] {
  const counts = new Map<string, number>()
  for (const item of picked) {
    const key = keyOf(item)
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  let min = Number.POSITIVE_INFINITY
  for (const item of pool) {
    const key = keyOf(item)
    if (!key) continue
    min = Math.min(min, counts.get(key) ?? 0)
  }
  const scarce = pool.filter((item) => {
    const key = keyOf(item)
    return key !== null && (counts.get(key) ?? 0) === min
  })
  return scarce.length > 0 ? scarce : [...pool]
}

function nounSolution(task: Task): string | null {
  if (task.type !== 'noun-kind' || task.interaction.kind !== 'choose') return null
  return task.interaction.correctId
}

function degreeSolution(task: Task): string | null {
  if (task.type !== 'adj-degree' || task.interaction.kind !== 'choose') return null
  return task.interaction.correctId
}

function formPerson(task: Task): string | null {
  if (task.type !== 'verb-form') return null
  return task.id.match(/-(ich|du|er|wir|ihr|sie)$/)?.[1] ?? null
}

function voiceTenseSolution(task: Task): string | null {
  if (task.type !== 'voice-tense' || task.interaction.kind !== 'choose') return null
  return task.interaction.correctId
}

function answerFamily(task: Task): string | null {
  if (task.type === 'case-identify' || task.type === 'case-question') return 'case'
  if (task.type === 'noun-kind') return 'noun'
  if (task.type === 'adj-degree') return 'degree'
  if (task.type === 'verb-form') return 'person'
  if (task.type === 'voice-tense') return 'voice-tense'
  return null
}

const CASE_KEYS: Record<string, string> = {
  Nominativ: 'nom',
  Genitiv: 'gen',
  Dativ: 'dat',
  Akkusativ: 'akk',
  'Wer oder was?': 'nom',
  'Wessen?': 'gen',
  'Wem?': 'dat',
  'Wen oder was?': 'akk',
}

/** Fachlicher Lösungswert, damit dieselbe Lösung nicht in Serie erscheint. */
export function answerKey(task: Task): string | null {
  if (task.type === 'case-identify' || task.type === 'case-question') {
    if (task.interaction.kind !== 'choose') return null
    return CASE_KEYS[task.interaction.correctId] ?? null
  }
  if (task.type === 'noun-kind') return nounSolution(task)
  if (task.type === 'adj-degree') return degreeSolution(task)
  if (task.type === 'verb-form') return formPerson(task)
  if (task.type === 'voice-tense') return voiceTenseSolution(task)
  return null
}

function difficultyTargets(count: number, mix: Readonly<Record<Difficulty, number>>): Record<Difficulty, number> {
  const raw1 = Math.round(count * mix[1])
  const raw2 = Math.round(count * mix[2])
  let raw3 = count - raw1 - raw2
  if (raw3 < 0) {
    return { 1: raw1 + raw3, 2: raw2, 3: 0 }
  }
  return { 1: raw1, 2: raw2, 3: raw3 }
}

function neededDifficulty(picked: readonly Task[], targets: Record<Difficulty, number>): Difficulty | null {
  const counts: Record<Difficulty, number> = { 1: 0, 2: 0, 3: 0 }
  for (const item of picked) counts[item.difficulty] += 1
  const remaining: Difficulty[] = ([1, 2, 3] as Difficulty[]).filter((level) => counts[level] < targets[level])
  if (remaining.length === 0) return null
  return remaining[0] ?? null
}
