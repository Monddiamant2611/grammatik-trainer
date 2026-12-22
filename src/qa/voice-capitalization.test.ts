import { describe, expect, it } from 'vitest'
import { AREAS, areaById, eyebrowClassName } from '../domain/areas'
import { capitalizationSentences } from '../data/capitalization'
import { voicePairs, voiceTenseLabels } from '../data/voice'
import { inputMatches, isCorrect } from '../engine/check'
import { allTasks, tasksFor } from '../engine/generate'
import { mulberry32 } from '../engine/random'
import { answerKey, buildRound } from '../engine/select'
import { contentFlags, flagCounts } from './content-flags'

const tasks = allTasks()
const byId = (id: string) => {
  const task = tasks.find((item) => item.id === id)
  if (!task) throw new Error(id)
  return task
}

function visibleTexts(): string[] {
  return tasks.flatMap((task) => [
    task.prompt,
    task.stimulus ?? '',
    task.typeLabel,
    task.feedbackCorrect,
    task.feedbackIncorrect,
    ...(task.interaction.kind === 'choose' ? task.interaction.options.map((option) => option.text) : []),
    ...(task.interaction.kind === 'input' ? task.interaction.correctAnswers : []),
  ])
}

describe('Aktiv und Passiv', () => {
  it('hält alle sechs Passivtempora im Pool', () => {
    const labels = new Set(voicePairs.map((pair) => voiceTenseLabels[pair.tense]))
    expect(labels).toEqual(new Set(Object.values(voiceTenseLabels)))
    expect(tasks.some((task) => task.id === 'voice-futur2')).toBe(true)
  })

  it('lässt Präsens die simulierten Tempusrunden nicht beherrschen', () => {
    const pool = tasksFor('voice')
    const counts: Record<string, number> = {}
    let maxStreak = 1
    let seen = 0
    for (let seed = 1; seed <= 200; seed += 1) {
      const round = buildRound({
        pool,
        count: 20,
        recentIds: [],
        preferred: new Set([1, 2, 3]),
        rng: mulberry32(seed),
      })
      const keys = round.filter((task) => task.type === 'voice-tense').map((task) => answerKey(task)).filter((key): key is string => Boolean(key))
      let streak = 1
      let last = ''
      for (const key of keys) {
        counts[key] = (counts[key] ?? 0) + 1
        seen += 1
        streak = key === last ? streak + 1 : 1
        last = key
        maxStreak = Math.max(maxStreak, streak)
      }
    }
    expect(seen).toBeGreaterThan(200)
    expect((counts['Passiv Präsens'] ?? 0) / seen).toBeLessThan(0.4)
    expect(maxStreak).toBeLessThanOrEqual(2)
  })

  it('entfernt triviale Zwei-Karten-Ordnung und Zwei-Optionen-Umformung', () => {
    expect(tasks.filter((task) => task.area === 'voice' && task.interaction.kind === 'order' && task.interaction.correctIds.length <= 2)).toEqual([])
    expect(tasks.filter((task) => (task.type === 'voice-to-passive' || task.type === 'voice-to-active') && task.interaction.kind === 'choose')).toEqual([])
    expect(byId('voice-form-geloest').interaction).toMatchObject({ kind: 'input', correctAnswers: ['wurde gelöst'] })
    expect(isCorrect(byId('voice-form-geloest'), { kind: 'input', value: 'wurde gelöst' })).toBe(true)
    const felix = byId('voice-to-active-felix')
    expect(felix.stimulus).toBe('Das Spielzeug wurde von Felix repariert.')
    expect(felix.interaction.kind).toBe('input')
    expect(isCorrect(felix, { kind: 'input', value: 'Felix reparierte das Spielzeug.' })).toBe(true)
    expect(isCorrect(felix, { kind: 'input', value: 'Felix reparierte das Spielzeug' })).toBe(true)
    expect(inputMatches(felix, 'felix reparierte das Spielzeug.')).toBe(false)
  })
})

describe('Groß- und Kleinschreibung', () => {
  it('prüft Kleinschreibung, Satzkorrektur, Nominalisierung und Kontraste', () => {
    expect(tasks.some((task) => task.type === 'cap-lower')).toBe(true)
    expect(tasks.some((task) => task.type === 'cap-compare' && task.interaction.kind === 'input')).toBe(true)
    const texts = visibleTexts().join('\n')
    expect(texts).toMatch(/essen/)
    expect(texts).toMatch(/Essen/)
    expect(texts).toMatch(/schwimmen|Schwimmen|schwimmt/)
    expect(texts).toMatch(/lesen|Lesen/)
    expect(texts).toMatch(/am Morgen/)
    expect(texts).toMatch(/im See|im klaren See/)
    expect(texts).toMatch(/beim Essen|Beim Essen/)
    expect(texts).toMatch(/zum Schwimmen|Zum Schwimmen/)
    expect(texts).toMatch(/Morgen fahren wir/)
    expect(texts).toMatch(/Am Morgen fahren wir/)
    expect(visibleTexts().some((text) => text.includes('Danke Sie'))).toBe(false)
    expect(capitalizationSentences.some((sentence) => sentence.correctSentence.includes('Danke Sie'))).toBe(false)
  })

  it('zeigt die Bereichsbezeichnung ohne Gross- oder GROSS-', () => {
    expect(areaById('capitalization').title).toBe('Groß- und Kleinschreibung')
    expect(AREAS.find((area) => area.id === 'capitalization')?.title).toBe('Groß- und Kleinschreibung')
    expect(eyebrowClassName('Groß- und Kleinschreibung')).toContain('eyebrow-keep-case')
    expect(eyebrowClassName('Aktiv & Passiv')).toBe('eyebrow')
    const visible = [
      areaById('capitalization').title,
      ...visibleTexts(),
    ].join('\n')
    expect(visible).not.toMatch(/Gross-/)
    expect(visible).not.toMatch(/GROSS-/)
  })

  it('wertet Satzkorrekturen case-sensitiv und mit optionalem Punkt', () => {
    const task = byId('cap-compare-xk105')
    expect(task.interaction.kind).toBe('input')
    expect(isCorrect(task, { kind: 'input', value: 'Am frühen Morgen läuft Mia mit ihrem Hund zum See.' })).toBe(true)
    expect(isCorrect(task, { kind: 'input', value: 'Am frühen Morgen läuft Mia mit ihrem Hund zum See' })).toBe(true)
    expect(isCorrect(task, { kind: 'input', value: 'am frühen morgen läuft mia mit ihrem hund zum see.' })).toBe(false)
  })
})

describe('Neue Qualitätsflags', () => {
  it('meldet die neuen Flags nicht', () => {
    expect(flagCounts(contentFlags(tasks))).toMatchObject({
      PASSIVE_TENSE_IMBALANCE: 0,
      TRIVIAL_ORDER_TASK: 0,
      TRANSFORMATION_AS_GUESSING: 0,
      CAPITALIZATION_ONE_SIDED: 0,
      CAPITALIZATION_TOO_EASY: 0,
      UNPRODUCTIVE_CAPITALIZATION_TASK: 0,
      GROSS_SPELLING_UI: 0,
    })
  })
})
