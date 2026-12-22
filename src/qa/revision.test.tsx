import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { TaskInteraction } from '../components/interactions/TaskInteraction'
import { editorialCaseSentenceCount } from '../data/case-contrast'
import { verbParadigms } from '../data/verbs'
import { describeSolution } from '../engine/answer-text'
import { isCorrect, trainingFeedback, wrongAnswer } from '../engine/check'
import { buildExam } from '../engine/exam'
import { allTasks, tasksFor } from '../engine/generate'
import { mulberry32 } from '../engine/random'
import { answerKey, buildRound } from '../engine/select'
import { modules } from '../foundations/content'
import { STORAGE_KEY } from '../progress/model'
import { ProgressProvider } from '../progress/ProgressContext'
import { contentFlags, flagCounts } from './content-flags'
import { weakCaseContexts } from './content-audit'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const tasks = allTasks()
const byId = (id: string) => {
  const task = tasks.find((item) => item.id === id)
  if (!task) throw new Error(id)
  return task
}

function memoryStorage(): Storage {
  const storage = new Map<string, string>()
  return {
    get length() { return storage.size },
    clear: () => storage.clear(),
    getItem: (key) => storage.get(key) ?? null,
    key: (index) => [...storage.keys()][index] ?? null,
    removeItem: (key) => { storage.delete(key) },
    setItem: (key, value) => { storage.set(key, value) },
  }
}

function renderApp(storage = memoryStorage()) {
  Object.defineProperty(window, 'localStorage', { configurable: true, value: storage })
  return render(
    <ProgressProvider>
      <App />
    </ProgressProvider>,
  )
}

function seedTutorialsDone(storage: Storage) {
  const areas = Object.fromEntries(
    ['nouns', 'cases', 'adjectives', 'verbs', 'tenses', 'voice', 'capitalization', 'spelling'].map((id) => [
      id,
      {
        foundationStep: 99,
        foundationsDone: true,
        tutorialStep: 99,
        tutorialCompleted: true,
        tutorialRevision: 1,
        attempted: 0,
        correct: 0,
        recent: [],
        lastLabel: '',
      },
    ]),
  )
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, areas, session: null }))
}

describe('Plural als Texteingabe', () => {
  it('stellt noun-plural-Heft als Texteingabe ohne Auswahlliste', () => {
    const task = byId('noun-plural-Heft')
    expect(task.interaction.kind).toBe('input')
    expect(task.prompt).toContain('Heft')
    render(<TaskInteraction task={task} answer={{ kind: 'input', value: '' }} locked={false} tone="training" onChange={() => undefined} />)
    expect(screen.getByRole('textbox', { name: 'Antwort eingeben' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Hefte' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Kinder' })).toBeNull()
  })

  it('wertet Pluralformen und Großschreibung getrennt', () => {
    const task = byId('noun-plural-Heft')
    expect(isCorrect(task, { kind: 'input', value: 'Hefte' })).toBe(true)
    expect(isCorrect(task, { kind: 'input', value: ' Hefte ' })).toBe(true)
    expect(isCorrect(task, { kind: 'input', value: 'hefte' })).toBe(true)
    expect(trainingFeedback(task, { kind: 'input', value: 'hefte' }, true)).toBe('Die Pluralform stimmt. Denk an die Großschreibung: Hefte.')
    expect(isCorrect(task, { kind: 'input', value: 'Heften' })).toBe(false)
    expect(trainingFeedback(task, { kind: 'input', value: 'Heften' }, false)).toBe('Noch nicht. Der Plural von „Heft“ lautet „Hefte“.')
    expect(describeSolution(task)).toBe('Hefte')
  })

  it('behält die bestehenden Plural-IDs und lässt keine Auswahl übrig', () => {
    const plurals = tasks.filter((task) => task.id.startsWith('noun-plural-'))
    expect(plurals.length).toBeGreaterThan(10)
    expect(plurals.every((task) => task.interaction.kind === 'input')).toBe(true)
    expect(plurals.map((task) => task.id)).toContain('noun-plural-Heft')
    expect(plurals.map((task) => task.id)).toContain('noun-plural-Hund')
    const wort = byId('noun-plural-Wort')
    expect(wort.interaction).toMatchObject({ kind: 'input', correctAnswers: ['Wörter', 'Worte'] })
    expect(isCorrect(wort, { kind: 'input', value: 'Worte' })).toBe(true)
  })

  it('übt den Plural im Tutorial nach der Einführung produktiv', () => {
    const nouns = modules.find((module) => module.area === 'nouns')
    const plural = nouns?.steps.find((step) => step.id === 'n4-plural')
    const first = nouns?.steps.find((step) => step.id === 'n4-plural-u1')
    const second = nouns?.steps.find((step) => step.id === 'n4-plural-u2')
    expect(plural?.try).toMatchObject({ kind: 'input', correctAnswers: ['Hunde'] })
    expect(first?.try).toMatchObject({ kind: 'input', correctAnswers: ['Kinder'] })
    expect(second?.try).toMatchObject({ kind: 'input', correctAnswers: ['Bücher'] })
  })

  it('sperrt die Eingabe nach dem Prüfen und verlangt vorher eine Eingabe', async () => {
    const user = userEvent.setup()
    const task = byId('noun-plural-Heft')
    let value = ''
    const view = render(
      <TaskInteraction
        task={task}
        answer={{ kind: 'input', value }}
        locked={false}
        tone="training"
        onChange={(answer) => {
          if (answer.kind === 'input') value = answer.value
        }}
      />,
    )
    const field = screen.getByRole('textbox', { name: 'Antwort eingeben' })
    expect(field).not.toHaveProperty('disabled', true)
    await user.type(field, 'Hefte')
    view.rerender(
      <TaskInteraction task={task} answer={{ kind: 'input', value: 'Hefte' }} locked tone="training" onChange={() => undefined} />,
    )
    expect((screen.getByRole('textbox', { name: 'Antwort eingeben' }) as HTMLInputElement).disabled).toBe(true)
  })
})

describe('Eindeutiges sie', () => {
  it('nennt bei kaufen die Mehrzahl', () => {
    const task = byId('verb-form-kaufen-sie')
    expect(task.prompt).not.toBe('Konjugiere „kaufen“ für „sie“.')
    expect(task.prompt).toMatch(/sie \(Plural\)|3\. Person Plural/)
  })

  it('meldet kein mehrdeutiges sie im Gesamtbestand', () => {
    expect(flagCounts(contentFlags(tasks)).AMBIGUOUS_SIE).toBe(0)
  })
})

describe('Redaktionelle Kasussätze', () => {
  it('ersetzt die automatisch verlängerten Sätze und behält die Zielphrase', () => {
    expect(byId('case-id-c92-0').stimulus).toBe('Mia schreibt ihrer Freundin eine Nachricht.')
    expect(byId('case-id-c92-0').target?.surface).toBe('ihrer Freundin')
    expect(byId('case-id-c12-0').stimulus).toBe('Das Dach des Hauses ist beschädigt, deshalb ruft der Besitzer einen Handwerker.')
    expect(byId('case-id-c12-0').target?.surface).toBe('des Hauses')
    expect(editorialCaseSentenceCount()).toBe(46)
    const banned = tasks.filter((task) => task.area === 'cases' && /mit dem Ball(?: des Bruders)?|Die Sonne scheint mit dem Ball/.test(task.stimulus ?? ''))
    expect(banned).toEqual([])
    for (const task of tasks.filter((item) => item.type === 'case-identify' || item.type === 'case-question')) {
      if (!task.target || !task.stimulus) continue
      expect(task.stimulus.includes(task.target.surface), task.id).toBe(true)
    }
    expect(weakCaseContexts()).toEqual([])
  })
})

describe('Kasusfolge in der Runde', () => {
  it('zieht denselben Kasus höchstens zweimal hintereinander', () => {
    const pool = tasksFor('cases')
    let maxStreak = 1
    for (let seed = 1; seed <= 80; seed += 1) {
      const round = buildRound({
        pool,
        count: 20,
        recentIds: [],
        preferred: new Set([1, 2, 3]),
        rng: mulberry32(seed),
      })
      expect(round).toHaveLength(20)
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

describe('Konjugation', () => {
  it('bildet die Formen mit eingeschobenem e und den Vokalwechsel', () => {
    const forms = Object.fromEntries(verbParadigms.map((verb) => [verb.infinitive, verb.forms]))
    expect(forms.arbeiten).toMatchObject({ du: 'arbeitest', er: 'arbeitet', ihr: 'arbeitet' })
    expect(forms.warten).toMatchObject({ du: 'wartest', er: 'wartet', ihr: 'wartet' })
    expect(forms.finden).toMatchObject({ du: 'findest', er: 'findet', ihr: 'findet' })
    expect(forms.bieten).toMatchObject({ du: 'bietest', er: 'bietet', ihr: 'bietet' })
    expect(forms.regnen).toMatchObject({ du: 'regnest', er: 'regnet', ihr: 'regnet' })
    expect(forms.laufen).toMatchObject({ du: 'läufst', er: 'läuft', ihr: 'lauft' })
    expect(forms.stoßen).toMatchObject({ du: 'stößt', er: 'stößt', ihr: 'stoßt' })
    expect(byId('verb-form-arbeiten-du').interaction).toMatchObject({ kind: 'input', correctAnswers: ['arbeitest'] })
    expect(byId('verb-form-laufen-er').interaction).toMatchObject({ kind: 'input', correctAnswers: ['läuft'] })
  })
})

describe('Texteingabe in Training und Prüfung', () => {
  it('prüft die Pluralform im Training und zeigt den Großschreibungshinweis', async () => {
    const user = userEvent.setup()
    let seed = 1
    for (; seed < 2000; seed += 1) {
      const round = buildRound({
        pool: tasksFor('nouns'),
        count: 20,
        recentIds: [],
        preferred: new Set([1]),
        rng: mulberry32(seed),
      })
      if (round[0]?.id === 'noun-plural-Heft') break
    }
    expect(seed).toBeLessThan(2000)
    vi.spyOn(Date, 'now').mockReturnValue(seed)
    const storage = memoryStorage()
    seedTutorialsDone(storage)
    renderApp(storage)
    const card = screen.getByRole('heading', { name: 'Substantive (Nomen) erkennen' }).closest('article')
    if (!card) throw new Error('Substantive')
    const practice = [...card.querySelectorAll('button')].find((button) => /Gemischt üben|Weiterüben/.test(button.textContent ?? ''))
    if (!practice) throw new Error('Übung starten')
    await user.click(practice)
    const start = screen.queryByRole('button', { name: 'Neue Runde starten' })
    if (start) await user.click(start)
    expect(document.querySelector('.exercise-card')?.getAttribute('data-task-id')).toBe('noun-plural-Heft')
    expect((screen.getByRole('button', { name: 'Prüfen' }) as HTMLButtonElement).disabled).toBe(true)
    await user.type(screen.getByRole('textbox', { name: 'Antwort eingeben' }), 'hefte')
    await user.click(screen.getByRole('button', { name: 'Prüfen' }))
    expect(screen.getByText('Die Pluralform stimmt. Denk an die Großschreibung: Hefte.')).toBeTruthy()
    expect((screen.getByRole('textbox', { name: 'Antwort eingeben' }) as HTMLInputElement).disabled).toBe(true)
  }, 60000)

  it('zeigt die Plural Lösung in der Prüfung erst in der Auswertung', async () => {
    const user = userEvent.setup()
    let seed = 1
    let exam: ReturnType<typeof buildExam> = []
    for (; seed < 2000; seed += 1) {
      exam = buildExam({ areas: ['nouns'], level: 'leicht', count: 10, rng: mulberry32(seed) })
      if (exam[0]?.interaction.kind === 'input') break
    }
    expect(exam[0]?.interaction.kind).toBe('input')
    vi.spyOn(Date, 'now').mockReturnValue(seed)
    renderApp()
    await user.click(screen.getByRole('button', { name: 'Prüfung starten' }))
    await user.click(screen.getByRole('button', { name: /Leicht/ }))
    await user.click(screen.getByRole('checkbox', { name: 'Alle Lernbereiche' }))
    await user.click(screen.getByRole('checkbox', { name: 'Substantive (Nomen)' }))
    await user.click(screen.getByRole('radio', { name: '10 Aufgaben' }))
    await user.click(screen.getByRole('button', { name: 'Prüfung beginnen' }))

    const first = exam[0]!
    const missedSolution = describeSolution(first)
    expect((screen.getByRole('button', { name: 'Antwort bestätigen' }) as HTMLButtonElement).disabled).toBe(true)
    const bad = wrongAnswer(first)
    await user.type(screen.getByRole('textbox', { name: 'Antwort eingeben' }), bad?.kind === 'input' ? bad.value : 'Heften')
    await user.click(screen.getByRole('button', { name: 'Antwort bestätigen' }))
    expect(screen.queryByText('Das stimmt.')).toBeNull()
    expect(screen.queryByText(/Richtige Antwort:/)).toBeNull()
    expect(screen.queryByText(missedSolution)).toBeNull()
    expect(screen.queryByText(/Noch nicht\. Der Plural/)).toBeNull()
    expect((screen.getByRole('textbox', { name: 'Antwort eingeben' }) as HTMLInputElement).disabled).toBe(true)

    for (let step = 1; step < 10; step += 1) {
      await user.click(screen.getByRole('button', { name: 'Nächste Aufgabe' }))
      const id = document.querySelector('.exercise-card')?.getAttribute('data-task-id') ?? ''
      const task = byId(id)
      if (task.interaction.kind === 'input') {
        const solution = task.interaction.correctAnswers[0] ?? ''
        await user.type(screen.getByRole('textbox', { name: 'Antwort eingeben' }), solution)
      } else if (task.interaction.kind === 'choose') {
        const interaction = task.interaction
        const label = interaction.options.find((option) => option.id === interaction.correctId)?.text ?? ''
        await user.click(screen.getByRole('button', { name: label }))
      } else if (task.interaction.kind === 'bool') {
        await user.click(screen.getByRole('button', { name: task.interaction.correct ? 'Stimmt' : 'Stimmt nicht' }))
      } else if (task.interaction.kind === 'mark') {
        const interaction = task.interaction
        for (const tokenId of interaction.correctIds) {
          const text = interaction.tokens.find((token) => token.id === tokenId)?.text ?? ''
          const button = screen.getAllByRole('button', { name: text }).find((entry) => !entry.hasAttribute('disabled'))
          if (button) await user.click(button)
        }
      } else if (task.interaction.kind === 'classify') {
        const interaction = task.interaction
        for (const item of interaction.items) {
          await user.click(screen.getByRole('button', { name: item.text }))
          const bucket = interaction.buckets.find((entry) => entry.id === interaction.solution[item.id])
          const heading = screen.getByRole('heading', { name: bucket?.label ?? '' })
          const section = heading.closest('section')
          if (!section) throw new Error('Gruppe fehlt')
          await user.click(section.querySelector('button')!)
        }
      } else {
        throw new Error(task.interaction.kind)
      }
      await user.click(screen.getByRole('button', { name: 'Antwort bestätigen' }))
      expect(screen.queryByText(/Richtige Antwort:/)).toBeNull()
    }
    await user.click(screen.getByRole('button', { name: 'Nächste Aufgabe' }))
    await user.click(screen.getByRole('button', { name: 'Fehler ansehen' }))
    expect(screen.getByText(/Richtige Antwort:/)).toBeTruthy()
    expect(screen.getByText(missedSolution)).toBeTruthy()
  }, 60000)
})
