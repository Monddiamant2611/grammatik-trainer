import { describe, expect, it } from 'vitest'
import { adjectives } from '../data/adjectives'
import { allTasks, tasksFor } from '../engine/generate'
import { mulberry32 } from '../engine/random'
import { answerKey, buildRound } from '../engine/select'
import { inputMatches, normalizeInput } from '../engine/check'
import { contentFlags, flagCounts } from './content-flags'
import type { Task } from '../engine/types'

const tasks = allTasks()
const byId = (id: string) => {
  const task = tasks.find((item) => item.id === id)
  if (!task) throw new Error(id)
  return task
}

function nounKindTasks(): Task[] {
  return tasks.filter((task) => task.type === 'noun-kind' && task.prompt.startsWith('Ist „') && task.interaction.kind === 'choose')
}

function maxFamilyStreak(round: readonly Task[], family: (task: Task) => string | null): number {
  let streak = 1
  let max = 1
  let last: string | null = null
  for (const task of round) {
    const key = family(task)
    if (!key) continue
    if (key === last) streak += 1
    else streak = 1
    last = key
    max = Math.max(max, streak)
  }
  return max
}

describe('Nomen-Erkennung', () => {
  it('mischt positive und negative Ist-ein-Substantiv-Aufgaben', () => {
    const items = nounKindTasks()
    const positive = items.filter((task) => task.interaction.kind === 'choose' && task.interaction.correctId === 'Nomen')
    const negative = items.filter((task) => task.interaction.kind === 'choose' && task.interaction.correctId === 'kein Nomen')
    expect(positive.length).toBeGreaterThan(0)
    expect(negative.length).toBeGreaterThan(0)
    expect(negative.length / items.length).toBeGreaterThanOrEqual(0.4)
    expect(negative.length / items.length).toBeLessThanOrEqual(0.6)
    expect(byId('noun-kind-n09-spielen').interaction).toMatchObject({ correctId: 'kein Nomen' })
    expect(byId('noun-kind-n10-Schwester').interaction).toMatchObject({ correctId: 'Nomen' })
  })

  it('vermeidet in vielen Nomen-Runden lange Ja-Nein-Serien und reine Positivrunden', () => {
    const pool = tasksFor('nouns')
    let maxStreak = 1
    for (let seed = 1; seed <= 200; seed += 1) {
      const round = buildRound({
        pool,
        count: 20,
        recentIds: [],
        preferred: new Set([1, 2, 3]),
        rng: mulberry32(seed),
      })
      const kind = round.filter((task) => task.type === 'noun-kind' && task.interaction.kind === 'choose')
      if (kind.length > 0) {
        expect(kind.some((task) => task.interaction.kind === 'choose' && task.interaction.correctId === 'kein Nomen') || kind.length < 5).toBe(true)
      }
      const streak = maxFamilyStreak(round, (task) => (
        task.type === 'noun-kind' && task.interaction.kind === 'choose' ? task.interaction.correctId : null
      ))
      maxStreak = Math.max(maxStreak, streak)
      expect(streak, `Seed ${seed}`).toBeLessThan(5)
      expect(streak, `Seed ${seed}`).toBeLessThanOrEqual(2)
    }
    expect(maxStreak).toBeLessThanOrEqual(2)
  })
})

describe('Adjektive und Komparation', () => {
  it('verwendet falscher nicht mehr als elementares Standardbeispiel', () => {
    expect(adjectives.some((item) => item.positive === 'falsch' || item.comparative === 'falscher')).toBe(false)
    expect(tasks.some((task) => task.stimulus === 'falscher' || task.prompt.includes('„falscher“') || task.prompt.includes('„falsch“'))).toBe(false)
  })

  it('hält Positiv, Komparativ und Superlativ im Pool', () => {
    const degrees = tasks.filter((task) => task.type === 'adj-degree' && task.interaction.kind === 'choose')
    const labels = new Set(degrees.map((task) => task.interaction.kind === 'choose' ? task.interaction.correctId : ''))
    expect(labels).toEqual(new Set(['Positiv', 'Komparativ', 'Superlativ']))
  })

  it('verteilt die Steigerungsstufen über 200 Runden ohne Dominanz und ohne Dreierserie', () => {
    const pool = tasksFor('adjectives')
    const counts = { Positiv: 0, Komparativ: 0, Superlativ: 0 }
    let maxStreak = 1
    for (let seed = 1; seed <= 200; seed += 1) {
      const round = buildRound({
        pool,
        count: 20,
        recentIds: [],
        preferred: new Set([1, 2, 3]),
        rng: mulberry32(1000 + seed),
      })
      for (const task of round) {
        if (task.type !== 'adj-degree' || task.interaction.kind !== 'choose') continue
        const label = task.interaction.correctId
        if (label === 'Positiv' || label === 'Komparativ' || label === 'Superlativ') counts[label] += 1
      }
      const streak = maxFamilyStreak(round, (task) => (
        task.type === 'adj-degree' && task.interaction.kind === 'choose' ? task.interaction.correctId : null
      ))
      maxStreak = Math.max(maxStreak, streak)
      expect(streak, `Seed ${seed}`).toBeLessThanOrEqual(2)
    }
    const total = counts.Positiv + counts.Komparativ + counts.Superlativ
    expect(total).toBeGreaterThan(200)
    for (const value of Object.values(counts)) {
      expect(value / total).toBeGreaterThan(0.25)
      expect(value / total).toBeLessThan(0.45)
    }
    expect(maxStreak).toBeLessThanOrEqual(2)
  })

  it('lässt das fehlende so nicht als Fehlerstelle von alt markieren', () => {
    const task = byId('adj-tap-xae5')
    expect(task.stimulus).not.toBe('Er ist alt wie sein Vater.')
    expect(task.interaction.kind).toBe('input')
    expect(task.stimulus).toContain('___')
    expect(task.interaction).toMatchObject({ kind: 'input', correctAnswers: ['so'] })
    expect(byId('adj-tap-ae5').interaction).toMatchObject({ kind: 'input', correctAnswers: ['so'] })
  })

  it('lässt Komparativ und Superlativ eintippen', () => {
    expect(byId('adj-comp-a75').interaction).toMatchObject({ kind: 'input', correctAnswers: ['klüger'] })
    expect(byId('adj-sup-a01').interaction).toMatchObject({ kind: 'input', correctAnswers: ['am schnellsten'] })
    expect(byId('adj-degree-a75-comparative').interaction.kind).toBe('choose')
  })
})

describe('Konjugation und produktive Verbformen', () => {
  it('nennt bei jeder finiten Bildung Person und Numerus', () => {
    const finite = tasks.filter((task) => task.type === 'verb-form' || task.type === 'verb-gap' || task.type === 'verb-preterite')
    expect(finite.length).toBeGreaterThan(100)
    for (const task of finite) {
      expect(task.prompt, task.id).toMatch(/\d\. Person (Singular|Plural)/)
    }
    for (const person of ['1. Person Singular', '2. Person Singular', '3. Person Singular', '1. Person Plural', '2. Person Plural', '3. Person Plural']) {
      expect(tasks.some((task) => task.type === 'verb-form' && task.prompt.includes(person))).toBe(true)
    }
    expect(byId('verb-form-kaufen-sie').prompt).toMatch(/3\. Person Plural/)
    expect(byId('verb-form-kaufen-sie').prompt).toMatch(/Plural/)
  })

  it('lässt Präsens, Präteritum und Partizip II eintippen', () => {
    expect(byId('verb-form-kaufen-du').interaction).toMatchObject({ kind: 'input', correctAnswers: ['kaufst'] })
    expect(byId('verb-past-wandern').interaction).toMatchObject({ kind: 'input', correctAnswers: ['wanderte'] })
    expect(byId('verb-past-wandern').prompt).toMatch(/3\. Person Singular/)
    expect(byId('verb-part-machen').interaction).toMatchObject({ kind: 'input', correctAnswers: ['gemacht'] })
    expect(byId('verb-part-essen').interaction).toMatchObject({ kind: 'input', correctAnswers: ['gegessen'] })
    expect(tasks.filter((task) => task.type === 'verb-form').every((task) => task.interaction.kind === 'input')).toBe(true)
    expect(tasks.filter((task) => task.type === 'verb-preterite').every((task) => task.interaction.kind === 'input')).toBe(true)
    expect(tasks.filter((task) => task.type === 'verb-participle').every((task) => task.interaction.kind === 'input')).toBe(true)
  })

  it('bietet keine Choice-Liste fremder Partizipien zu machen', () => {
    const task = byId('verb-part-machen')
    expect(task.interaction.kind).toBe('input')
    expect(task.prompt).toBe('Wie lautet das Partizip II von „machen“?')
  })

  it('normalisiert Leerzeichen bei Verbformen', () => {
    const task = byId('verb-form-kaufen-du')
    expect(normalizeInput('  kaufst  ')).toBe('kaufst')
    expect(inputMatches(task, '  kaufst  ')).toBe(true)
    expect(inputMatches(task, 'kaufst')).toBe(true)
  })

  it('verteilt die sechs Personen in 200 Konjugationsrunden', () => {
    const pool = tasksFor('verbs')
    const counts: Record<string, number> = { ich: 0, du: 0, er: 0, wir: 0, ihr: 0, sie: 0 }
    for (let seed = 1; seed <= 200; seed += 1) {
      const round = buildRound({
        pool,
        count: 20,
        recentIds: [],
        preferred: new Set([1, 2, 3]),
        rng: mulberry32(2000 + seed),
      })
      const persons = round
        .filter((task) => task.type === 'verb-form')
        .map((task) => task.id.match(/-(ich|du|er|wir|ihr|sie)$/)?.[1])
        .filter((person): person is string => Boolean(person))
      for (const person of persons) counts[person] = (counts[person] ?? 0) + 1
      let streak = 1
      for (let index = 1; index < persons.length; index += 1) {
        if (persons[index] === persons[index - 1]) streak += 1
        else streak = 1
        expect(streak, `Seed ${seed}`).toBeLessThanOrEqual(2)
      }
    }
    const total = Object.values(counts).reduce((sum, value) => sum + value, 0)
    expect(total).toBeGreaterThan(200)
    for (const person of Object.keys(counts)) {
      expect(counts[person], person).toBeGreaterThan(0)
      expect((counts[person] ?? 0) / total, person).toBeGreaterThan(0.1)
    }
    const hard = (counts.du ?? 0) + (counts.er ?? 0) + (counts.ihr ?? 0)
    expect(hard / total).toBeGreaterThan(0.4)
  })
})

describe('Verbgruppen und Zeitformen', () => {
  it('verwendet die kurzen Standardsätze nicht mehr zum Markieren', () => {
    const marking = tasks.filter((task) => task.type === 'verb-perfect' || task.type === 'tense-parts')
    expect(marking.some((task) => task.stimulus === 'Wir haben gegessen.')).toBe(false)
    expect(marking.some((task) => task.stimulus === 'Ben hatte Brot gekauft.')).toBe(false)
    expect(byId('verb-perfect-p04').stimulus).toBe('Wir haben gestern nach dem Training gemeinsam in der Mensa gegessen.')
    expect(byId('tense-parts-kaufen-plusquam').stimulus).toBe('Ben hatte am Samstag frisches Brot für das gemeinsame Frühstück gekauft.')
  })

  it('behält die Zielverbteile eindeutig markierbar', () => {
    const perfect = byId('verb-perfect-p04')
    expect(perfect.interaction.kind).toBe('mark')
    if (perfect.interaction.kind === 'mark') {
      const words = perfect.interaction.correctIds.map((id) => perfect.interaction.kind === 'mark' ? perfect.interaction.tokens.find((token) => token.id === id)?.text : '')
      expect(words).toEqual(['haben', 'gegessen'])
    }
    const tense = byId('tense-parts-kaufen-plusquam')
    if (tense.interaction.kind === 'mark') {
      const words = tense.interaction.correctIds.map((id) => tense.interaction.kind === 'mark' ? tense.interaction.tokens.find((token) => token.id === id)?.text : '')
      expect(words).toEqual(['hatte', 'gekauft'])
    }
    expect(byId('verb-perfect-p01').stimulus).toContain('habe')
    expect(byId('verb-perfect-p01').stimulus).toContain('gelernt')
  })
})

describe('Neue Qualitätsflags und Kasusserie', () => {
  it('meldet keine neuen und keine alten Kernflags', () => {
    expect(flagCounts(contentFlags(tasks))).toMatchObject({
      NOUN_RECOGNITION_ONE_SIDED: 0,
      NON_GRADABLE_ADJECTIVE: 0,
      COMPARATION_DEGREE_IMBALANCE: 0,
      MISSING_PERSON_NUMBER: 0,
      PRODUCTIVE_FORM_AS_CHOICE: 0,
      MISSING_TOKEN_MARKED_AS_ERROR: 0,
      TOO_SHORT_VERB_CONTEXT: 0,
      AMBIGUOUS_SIE: 0,
    })
  })

  it('hält die Kasusserie in 200 Runden bei höchstens zwei', () => {
    const pool = tasksFor('cases')
    let maxStreak = 1
    for (let seed = 1; seed <= 200; seed += 1) {
      const round = buildRound({
        pool,
        count: 20,
        recentIds: [],
        preferred: new Set([1, 2, 3]),
        rng: mulberry32(3000 + seed),
      })
      let streak = 1
      for (let index = 1; index < round.length; index += 1) {
        const current = answerKey(round[index]!)
        const previous = answerKey(round[index - 1]!)
        if (current && current === previous) streak += 1
        else streak = 1
        maxStreak = Math.max(maxStreak, streak)
        expect(streak, `Seed ${seed}`).toBeLessThanOrEqual(2)
      }
    }
    expect(maxStreak).toBeLessThanOrEqual(2)
  })
})
