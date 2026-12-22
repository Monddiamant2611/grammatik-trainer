import type { AreaId } from '../domain/areas'
import { adjectives } from '../data/adjectives'
import { persons, verbParadigms, type Person } from '../data/verbs'
import { allTasks } from '../engine/generate'
import type { Task } from '../engine/types'
import { modules } from '../foundations/content'
import type { FoundationTry } from '../foundations/types'

export const FLAG_NAMES = [
  'AMBIGUOUS_TARGET',
  'ANSWER_REVEALED',
  'QUESTION_ANSWER_MISMATCH',
  'AMBIGUOUS_PERSON_NUMBER',
  'WEAK_DISTRACTORS',
  'TOO_EASY_FOR_DIFFICULTY',
  'BOOLEAN_LOW_VALUE',
  'MISSING_CONTEXT',
  'MISSING_TARGET_MARK',
  'AMBIGUOUS_SIE',
  'NOUN_RECOGNITION_ONE_SIDED',
  'NON_GRADABLE_ADJECTIVE',
  'COMPARATION_DEGREE_IMBALANCE',
  'MISSING_PERSON_NUMBER',
  'PRODUCTIVE_FORM_AS_CHOICE',
  'MISSING_TOKEN_MARKED_AS_ERROR',
  'TOO_SHORT_VERB_CONTEXT',
] as const

export type FlagName = (typeof FLAG_NAMES)[number]

export interface ContentFlag {
  flag: FlagName
  id: string
  area: AreaId
}

const PRONOUNS = new Set(['ich', 'du', 'er', 'wir', 'ihr', 'sie'])
const PERSON_LABEL = /^\d\. Person (Singular|Plural)$/
const PERSON_NUMBER = /\d\. Person (Singular|Plural)/
const NON_GRADABLE = new Set(['falsch', 'einzig', 'perfekt', 'maximal', 'minimal', 'optimal', 'tot', 'schwanger', 'echt', 'gerade', 'rund'])
const PRODUCTIVE_FORM_TYPES = new Set([
  'verb-form',
  'verb-gap',
  'verb-lemma',
  'verb-preterite',
  'verb-participle',
  'adj-comparative',
  'adj-superlative',
])
const FINITE_FORMATION_TYPES = new Set(['verb-form', 'verb-gap', 'verb-preterite'])

export function contentFlags(tasks: readonly Task[] = allTasks()): ContentFlag[] {
  const flags: ContentFlag[] = []
  for (const task of tasks) {
    const add = (flag: FlagName) => flags.push({ flag, id: task.id, area: task.area })
    if (task.target && task.stimulus) {
      const escaped = task.target.surface.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const found = task.stimulus.match(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'gu'))
      if (found?.length !== 1) add('AMBIGUOUS_TARGET')
    }
    if ((task.type === 'case-identify' || task.type === 'case-question') && !task.target) add('MISSING_TARGET_MARK')
    if (/markiert/i.test(task.prompt) && task.stimulus && !task.target) add('MISSING_TARGET_MARK')
    if (task.stimulus?.includes('→')) add('ANSWER_REVEALED')
    if (task.interaction.kind === 'choose' && task.stimulus && /Komparativform|Steigerung von/.test(task.prompt) && task.stimulus.includes(task.interaction.correctId)) {
      add('ANSWER_REVEALED')
    }
    if (task.type === 'verb-person' && task.interaction.kind === 'choose') {
      const labels = task.interaction.options.map((option) => option.text)
      if (labels.some((label) => PRONOUNS.has(label)) || labels.some((label) => !PERSON_LABEL.test(label))) add('QUESTION_ANSWER_MISMATCH')
      const parsed = task.id.match(/^verb-person-(.+)-(ich|du|er|wir|ihr|sie)$/)
      if (parsed) {
        const verb = verbParadigms.find((item) => item.infinitive === parsed[1])
        const person = parsed[2] as Person
        const form = verb?.forms[person]
        const shared = verb && form ? persons.filter((item) => verb.forms[item] === form).length > 1 : false
        if (shared && !task.target) {
          add('AMBIGUOUS_PERSON_NUMBER')
          add('MISSING_CONTEXT')
        }
      }
    }
    if (task.type === 'verb-form' && task.difficulty >= 2 && /für „(?:ich|du|er|wir|ihr|sie)“/.test(task.prompt)) add('TOO_EASY_FOR_DIFFICULTY')
    if (task.type === 'verb-form' && task.difficulty === 3 && !/Präsens|Präteritum/.test(task.prompt)) add('TOO_EASY_FOR_DIFFICULTY')
    if (task.interaction.kind === 'bool' && (task.prompt.startsWith('Bekommt') || task.stimulus?.includes('→'))) add('BOOLEAN_LOW_VALUE')
    if (task.interaction.kind === 'choose' && task.interaction.options.some((option) => option.text === 'Banane')) add('WEAK_DISTRACTORS')
    const texts = [
      task.prompt,
      task.stimulus ?? '',
      task.feedbackCorrect,
      task.feedbackIncorrect,
      ...(task.interaction.kind === 'choose' ? task.interaction.options.map((option) => option.text) : []),
    ]
    if (ambiguousSie(texts.join(' '))) add('AMBIGUOUS_SIE')
    if (FINITE_FORMATION_TYPES.has(task.type) && !PERSON_NUMBER.test(task.prompt)) add('MISSING_PERSON_NUMBER')
    if (PRODUCTIVE_FORM_TYPES.has(task.type) && task.interaction.kind === 'choose') add('PRODUCTIVE_FORM_AS_CHOICE')
    if (isNonGradableComparison(task)) add('NON_GRADABLE_ADJECTIVE')
    if (missingTokenMarkedAsError(task)) add('MISSING_TOKEN_MARKED_AS_ERROR')
    if (tooShortVerbContext(task)) add('TOO_SHORT_VERB_CONTEXT')
  }
  if (nounRecognitionOneSided(tasks)) {
    flags.push({ flag: 'NOUN_RECOGNITION_ONE_SIDED', id: 'noun-kind-pool', area: 'nouns' })
  }
  if (comparationDegreeImbalance(tasks)) {
    flags.push({ flag: 'COMPARATION_DEGREE_IMBALANCE', id: 'adj-degree-pool', area: 'adjectives' })
  }
  for (const module of modules) {
    for (const step of module.steps) {
      const texts = tutorialTexts(step.lead, step.examples, step.observation, step.explanation, step.merksatz, step.try)
      if (ambiguousSie(texts.join(' '))) flags.push({ flag: 'AMBIGUOUS_SIE', id: step.id, area: module.area })
    }
  }
  return flags
}

function tutorialTexts(
  lead: string,
  examples: readonly string[] | undefined,
  observation: string,
  explanation: string,
  merksatz: string | undefined,
  attempt: FoundationTry,
): string[] {
  const texts = [lead, observation, explanation, merksatz ?? '', ...(examples ?? [])]
  if (attempt.kind === 'choice') texts.push(attempt.prompt, ...attempt.options.map((option) => option.text))
  if (attempt.kind === 'input') texts.push(attempt.prompt)
  if (attempt.kind === 'compare') texts.push(attempt.prompt, attempt.left, attempt.right)
  if (attempt.kind === 'series') {
    for (const question of attempt.questions) texts.push(question.stimulus, question.prompt, ...question.options.map((option) => option.text))
  }
  return texts
}

/** Isoliertes „sie“ ohne Person, Numerus oder Satzkontext. */
export function ambiguousSie(text: string): boolean {
  const cleaned = text
    .replace(/er\/sie\/es/giu, ' ')
    .replace(/sie\/Sie/g, ' ')
    .replace(/sie\s*\((?:Plural|Singular|eine Person)\)/giu, ' ')
    .replace(/Sie\s*\(Höflichkeitsform\)/g, ' ')
  if (!/(?<![\p{L}])sie(?![\p{L}])/iu.test(cleaned)) return false
  if (/(?<![\p{L}])sie(?![\p{L}])/u.test(cleaned) && !clearSieContext(cleaned)) return true
  const polite = cleaned.match(/(?<![\p{L}])Sie(?![\p{L}])/gu) ?? []
  if (polite.length === 0) return false
  if (/Höflichkeitsform|Anrede/u.test(cleaned)) return false
  return /für\s+[„"]Sie[“"]|Konjugiere/u.test(cleaned)
}

function nounRecognitionOneSided(tasks: readonly Task[]): boolean {
  const items = tasks.filter((task) => task.type === 'noun-kind' && task.prompt.startsWith('Ist „') && task.interaction.kind === 'choose')
  if (items.length === 0) return true
  const negative = items.filter((task) => task.interaction.kind === 'choose' && task.interaction.correctId === 'kein Nomen').length
  const share = negative / items.length
  return share < 0.4 || share > 0.6
}

function comparationDegreeImbalance(tasks: readonly Task[]): boolean {
  const items = tasks.filter((task) => task.type === 'adj-degree' && task.interaction.kind === 'choose')
  if (items.length === 0) return true
  const counts = { Positiv: 0, Komparativ: 0, Superlativ: 0 }
  for (const task of items) {
    if (task.interaction.kind !== 'choose') continue
    if (task.interaction.correctId in counts) counts[task.interaction.correctId as keyof typeof counts] += 1
  }
  return Object.values(counts).some((count) => {
    const share = count / items.length
    return share < 0.25 || share > 0.45
  })
}

function isNonGradableComparison(task: Task): boolean {
  if (task.type !== 'adj-degree' && task.type !== 'adj-comparative' && task.type !== 'adj-superlative') return false
  const quoted = task.prompt.match(/„([^“]+)“/)?.[1]
  const forms = [quoted, task.stimulus].filter((value): value is string => Boolean(value))
  return adjectives.some((item) => NON_GRADABLE.has(item.positive) && forms.some((form) => (
    form === item.positive || form === item.comparative || form === item.superlative
  )))
}

function missingTokenMarkedAsError(task: Task): boolean {
  if (task.interaction.kind !== 'mark' || task.typeLabel !== 'Fehlerstelle antippen' || !task.stimulus) return false
  const correct = task.feedbackCorrect.match(/Richtig ist: (.+)$/)?.[1]
  if (!correct) return false
  const marked = task.interaction.correctIds
    .map((id) => task.interaction.kind === 'mark' ? task.interaction.tokens.find((token) => token.id === id)?.text : undefined)
    .filter((word): word is string => Boolean(word))
  const faultyWords: string[] = task.stimulus.match(/[\p{L}]+/gu) ?? []
  const correctWords: string[] = correct.match(/[\p{L}]+/gu) ?? []
  const added = correctWords.filter((word) => !faultyWords.includes(word))
  return added.length > 0 && marked.every((word) => correctWords.includes(word))
}

function tooShortVerbContext(task: Task): boolean {
  if (task.type !== 'verb-perfect' && task.type !== 'tense-parts') return false
  if (!task.stimulus) return true
  const words = task.stimulus.replace(/[„“"!?.,:;]/g, '').split(/\s+/).filter(Boolean)
  return words.length < 6
}

function clearSieContext(text: string): boolean {
  if (/Plural|Mehrzahl|Singular|eine Person|Höflichkeitsform|Anrede|Nomen|Wörter|Satzanfang/u.test(text)) return true
  return /\b(?:Mia|Lisa|Nina|Anna|Hannah|Lena|Eva|Frau)\b/u.test(text)
}

export function flagCounts(flags: readonly ContentFlag[] = contentFlags()): Record<FlagName, number> {
  const counts = Object.fromEntries(FLAG_NAMES.map((name) => [name, 0])) as Record<FlagName, number>
  for (const item of flags) counts[item.flag] += 1
  return counts
}

export function flagReport(flags: readonly ContentFlag[] = contentFlags()): string[] {
  const counts = flagCounts(flags)
  return FLAG_NAMES.map((name) => {
    const sample = flags.filter((item) => item.flag === name).slice(0, 8).map((item) => `${item.id} (${item.area})`)
    return sample.length > 0 ? `${name}: ${counts[name]} | ${sample.join(', ')}` : `${name}: ${counts[name]}`
  })
}
