import type { AreaId } from '../domain/areas'
import { adjectives, adjectiveErrors, comparisonSentences } from '../data/adjectives'
import {
  accusativePrepositions,
  articleParadigms,
  caseLabels,
  caseQuestions,
  caseSentences,
  dativePrepositions,
  hundParadigm,
  prepositionExamples,
  type CaseId,
} from '../data/cases'
import { withEditorialCaseContext } from '../data/case-contrast'
import { capitalizationSentences, reasonLabels } from '../data/capitalization'
import {
  articleProbes,
  capitalizationPairs,
  concreteAbstract,
  nounCategories,
  nounSentences,
  pluralProbes,
  properNames,
} from '../data/nouns'
import { nonNounFeedback, recognitionNegatives, NON_NOUN_LEXICON } from '../data/noun-recognition'
import { commaSentences, confusedWords, sWords, spellingPairs, syllableItems } from '../data/spelling'
import { tenseIds, tenseLabels, tensePools, recognitionSentences, timelineLabels, timelineOrder } from '../data/tenses'
import { gapSentences, participlePairs, perfectItems, persons, preteriteForms, verbParadigms, type Person } from '../data/verbs'
import { voiceErrors, voicePairs, voicePatternSentence, voiceTenseLabels, type VoiceTense } from '../data/voice'
import { rngFromString, shuffle } from './random'
import type { ChoiceOption, Difficulty, Task } from './types'

/** Stufe 1 zeigt den Fachbegriff mit Brücke, ab Stufe 2 nur den Fachbegriff. */
function withBridge(difficulty: Difficulty, term: string, bridge: string): string {
  return difficulty === 1 ? `${term} (${bridge})` : term
}
import { distinct, idsForWords, listWords, renderCommas, renderToggle, requireWord, wordTokens } from './text'

const caseIds: CaseId[] = ['nom', 'gen', 'dat', 'akk']
const voiceTenseIds: VoiceTense[] = ['praesens', 'praeteritum', 'perfekt', 'plusquam', 'futur1', 'futur2']

function options(texts: readonly string[]): ChoiceOption[] {
  return distinct(texts).map((text) => ({ id: text, text }))
}

const nounChoice: ChoiceOption[] = [
  { id: 'Nomen', text: 'Substantiv (Nomen)' },
  { id: 'kein Nomen', text: 'kein Substantiv' },
]

function task(input: Task): Task {
  if (!input.feedbackCorrect.trim() || !input.feedbackIncorrect.trim()) {
    throw new Error(`Feedback fehlt: ${input.id}`)
  }
  if (input.target && (!input.stimulus || !input.stimulus.includes(input.target.surface))) {
    throw new Error(`Ziel fehlt im Satz: ${input.id}`)
  }
  if (input.interaction.kind === 'choose' && input.interaction.options.length >= 3) {
    return {
      ...input,
      interaction: {
        ...input.interaction,
        options: shuffle(input.interaction.options, rngFromString(`${input.id}-options`)),
      },
    }
  }
  return input
}

function marked(sentence: string, surface: string): { surface: string } | undefined {
  const escaped = surface.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const found = sentence.match(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'gu'))
  return found?.length === 1 ? { surface } : undefined
}

function maxDifficulty(base: Difficulty, floor: Difficulty): Difficulty {
  return (Math.max(base, floor) as Difficulty)
}

export function buildNounTasks(): Task[] {
  const tasks: Task[] = []
  for (const item of nounSentences) {
    const tokens = wordTokens(item.sentence)
    const correctIds = idsForWords(tokens, item.nouns, item.id)
    for (const trap of item.traps) requireWord(item.sentence, trap, item.id)
    const trapNote = item.traps.length > 0
      ? ` ${listWords(item.traps)} ${item.traps.length === 1 ? 'ist kein Substantiv' : 'sind keine Substantive'}.`
      : ''
    const feedback = `Substantive bezeichnen Personen, Tiere, Dinge, Pflanzen, Orte, Gefühle oder Namen. Hier sind das ${listWords(item.nouns)}.${trapNote}`
    tasks.push(task({
      id: `noun-mark-${item.id}`,
      area: 'nouns',
      type: 'noun-mark',
      typeLabel: 'Substantive markieren',
      difficulty: item.difficulty,
      tags: ['nomen'],
      prompt: 'Markiere alle Substantive.',
      stimulus: item.sentence,
      interaction: { kind: 'mark', tokens, correctIds, mode: 'multi' },
      feedbackCorrect: feedback,
      feedbackIncorrect: feedback,
    }))
    if (item.text) {
      tasks.push(task({
        id: `noun-text-${item.id}`,
        area: 'nouns',
        type: 'noun-text',
        typeLabel: 'Substantive im Text',
        difficulty: maxDifficulty(item.difficulty, 2),
        tags: ['nomen', 'text'],
        prompt: 'Markiere alle Substantive in diesem Text.',
        stimulus: item.sentence,
        interaction: { kind: 'mark', tokens, correctIds, mode: 'multi' },
        feedbackCorrect: feedback,
        feedbackIncorrect: feedback,
      }))
    }
    const extraNegatives = recognitionNegatives(item.sentence, item.nouns, item.traps)
    const judged = distinct([...item.nouns, ...item.traps, ...extraNegatives.map((entry) => entry.word)])
    for (const word of judged) {
      const isNoun = item.nouns.includes(word)
      const wordClass = extraNegatives.find((entry) => entry.word === word)?.wordClass
        ?? NON_NOUN_LEXICON[word.toLocaleLowerCase('de')]
      const because = isNoun
        ? `„${word}“ bezeichnet eine Person, ein Ding, einen Ort, ein Gefühl oder einen Namen. Deshalb ist es ein Substantiv.`
        : wordClass
          ? nonNounFeedback(word, wordClass, item.sentence)
          : `„${word}“ steht hier groß, weil es am Satzanfang steht. Großschreibung allein macht es nicht zum Substantiv.`
      const negative = !isNoun
      tasks.push(task({
        id: `noun-kind-${item.id}-${word}`,
        area: 'nouns',
        type: 'noun-kind',
        typeLabel: 'Substantiv (Nomen)',
        difficulty: item.traps.includes(word) || (negative && item.sentence.startsWith(word)) ? 3 : item.difficulty,
        tags: ['nomen', 'abgrenzung'],
        prompt: `Ist „${word}“ in diesem Satz ein Substantiv (Nomen)?`,
        stimulus: item.sentence,
        target: marked(item.sentence, word),
        interaction: {
          kind: 'choose',
          layout: 'pair',
          options: nounChoice,
          correctId: isNoun ? 'Nomen' : 'kein Nomen',
        },
        feedbackCorrect: because,
        feedbackIncorrect: because,
      }))
    }
  }

  for (const probe of articleProbes) {
    tasks.push(task({
      id: `noun-article-${probe.word}`,
      area: 'nouns',
      type: 'noun-article',
      typeLabel: 'Artikelprobe',
      difficulty: 1,
      tags: ['nomen', 'artikel'],
      prompt: 'Welche Artikelprobe passt?',
      stimulus: probe.word,
      interaction: { kind: 'choose', layout: 'stack', options: options(probe.options), correctId: probe.correct },
      feedbackCorrect: `Vor „${probe.word}“ passt ${probe.correct}. Vor viele Substantive kann man einen Artikel setzen.`,
      feedbackIncorrect: `Vor „${probe.word}“ passt ${probe.correct}. Vor viele Substantive kann man einen Artikel setzen.`,
    }))
  }

  for (const probe of pluralProbes) {
    const accepted = 'alternates' in probe && Array.isArray(probe.alternates) ? [probe.plural, ...probe.alternates] : [probe.plural]
    tasks.push(task({
      id: `noun-plural-${probe.singular}`,
      area: 'nouns',
      type: 'noun-plural',
      typeLabel: 'Plural bilden',
      difficulty: 1,
      tags: ['nomen', 'mehrzahl'],
      prompt: `Wie lautet der Plural (Mehrzahl) von „${probe.singular}“?`,
      interaction: { kind: 'input', correctAnswers: accepted, ignoreCase: true, placeholder: 'Plural eingeben' },
      feedbackCorrect: `Die Mehrzahl von ${probe.singular} lautet ${probe.plural}. Viele Substantive können in Einzahl und Mehrzahl stehen.`,
      feedbackIncorrect: `Noch nicht. Der Plural von „${probe.singular}“ lautet „${probe.plural}“.`,
    }))
  }

  for (const item of concreteAbstract) {
    tasks.push(task({
      id: `noun-abstract-${item.word}`,
      area: 'nouns',
      type: 'noun-abstract',
      typeLabel: 'Konkret oder abstrakt',
      difficulty: item.kind === 'abstrakt' ? 2 : 1,
      tags: ['nomen', item.kind],
      prompt: item.kind === 'abstrakt'
        ? `Ist „${item.word}“ ein konkretes oder ein abstraktes Substantiv?`
        : `Ist „${item.word}“ ein konkretes Substantiv (sinnlich wahrnehmbar) oder ein abstraktes Substantiv?`,
      interaction: {
        kind: 'choose',
        layout: 'pair',
        options: options(['konkret', 'abstrakt']),
        correctId: item.kind,
      },
      feedbackCorrect: item.kind === 'konkret'
        ? `„${item.word}“ kann man wahrnehmen. Deshalb ist es ein konkretes Substantiv.`
        : `„${item.word}“ kann man nicht anfassen. Deshalb ist es ein abstraktes Substantiv.`,
      feedbackIncorrect: item.kind === 'konkret'
        ? `„${item.word}“ kann man wahrnehmen. Deshalb ist es ein konkretes Substantiv.`
        : `„${item.word}“ kann man nicht anfassen. Deshalb ist es ein abstraktes Substantiv.`,
    }))
  }

  tasks.push(task({
    id: 'noun-abstract-sort',
    area: 'nouns',
    type: 'noun-sort',
    typeLabel: 'Kategorien bilden',
    difficulty: 2,
    tags: ['nomen', 'sortieren'],
    prompt: 'Ordne die Substantive zu: konkret oder abstrakt.',
    interaction: {
      kind: 'classify',
      items: concreteAbstract.map((item) => ({ id: item.word, text: item.word })),
      buckets: [{ id: 'konkret', label: 'konkret' }, { id: 'abstrakt', label: 'abstrakt' }],
      solution: Object.fromEntries(concreteAbstract.map((item) => [item.word, item.kind])),
    },
    feedbackCorrect: 'Tisch und Hund sind konkret. Freude, Mut, Zeit und Liebe sind abstrakt.',
    feedbackIncorrect: 'Tisch und Hund kann man wahrnehmen. Freude, Mut, Zeit und Liebe sind abstrakte Substantive.',
  }))

  tasks.push(task({
    id: 'noun-category-sort',
    area: 'nouns',
    type: 'noun-sort',
    typeLabel: 'Kategorien bilden',
    difficulty: 1,
    tags: ['nomen', 'sortieren'],
    prompt: 'Was bezeichnen diese Substantive?',
    interaction: {
      kind: 'classify',
      items: nounCategories.map((item) => ({ id: item.id, text: item.word })),
      buckets: nounCategories.map((item) => ({ id: item.id, label: item.label })),
      solution: Object.fromEntries(nounCategories.map((item) => [item.id, item.id])),
    },
    feedbackCorrect: 'Lehrer ist eine Person, Hund ein Tier, Buch ein Ding, Rose eine Pflanze, Berlin ein Ort und Freude ein Gefühl.',
    feedbackIncorrect: 'Lehrer ist eine Person, Hund ein Tier, Buch ein Ding, Rose eine Pflanze, Berlin ein Ort und Freude ein Gefühl.',
  }))

  for (const name of properNames) {
    const host = nounSentences.find((item) => item.nouns.includes(name))
    tasks.push(task({
      id: `noun-name-${name}`,
      area: 'nouns',
      type: 'noun-kind',
      typeLabel: 'Substantiv (Nomen)',
      difficulty: 2,
      tags: ['nomen', 'eigenname'],
      prompt: `Ist „${name}“ ein Substantiv (Nomen)?`,
      stimulus: host?.sentence ?? name,
      target: host && host.sentence.length > name.length + 4 ? marked(host.sentence, name) : undefined,
      interaction: { kind: 'choose', layout: 'pair', options: nounChoice, correctId: 'Nomen' },
      feedbackCorrect: `„${name}“ ist ein Eigenname. Auch Eigennamen sind Substantive.`,
      feedbackIncorrect: `„${name}“ ist ein Eigenname. Auch Eigennamen sind Substantive.`,
    }))
  }

  for (const pair of capitalizationPairs) {
    tasks.push(task({
      id: `noun-cap-${pair.error}`,
      area: 'nouns',
      type: 'noun-error',
      typeLabel: 'Fehler finden',
      difficulty: 1,
      tags: ['nomen', 'großschreibung'],
      prompt: 'Welche Schreibung ist richtig?',
      interaction: { kind: 'choose', layout: 'pair', options: options([pair.faulty, pair.correct]), correctId: pair.correct },
      feedbackCorrect: `Substantive schreibt man groß: ${pair.correct}.`,
      feedbackIncorrect: `Substantive schreibt man groß: ${pair.correct}.`,
    }))
    const tokens = wordTokens(pair.faulty)
    const errorIds = idsForWords(tokens, [pair.error], pair.faulty)
    tasks.push(task({
      id: `noun-tap-${pair.error}`,
      area: 'nouns',
      type: 'noun-tap',
      typeLabel: 'Fehlerstelle antippen',
      difficulty: 2,
      tags: ['nomen', 'großschreibung'],
      prompt: 'Tippe das Wort an, das großgeschrieben werden muss.',
      stimulus: pair.faulty,
      interaction: { kind: 'mark', tokens, correctIds: errorIds, mode: 'single' },
      feedbackCorrect: `„${pair.error}“ ist ein Substantiv und steht groß: ${pair.correct}.`,
      feedbackIncorrect: `„${pair.error}“ ist ein Substantiv und steht groß: ${pair.correct}.`,
    }))
  }

  return tasks
}

export function buildCaseTasks(): Task[] {
  const tasks: Task[] = []
  const caseOptions = options(caseIds.map((id) => caseLabels[id]))
  const questionOptions = options(caseIds.map((id) => caseQuestions[id]))

  for (const sentence of caseSentences.map(withEditorialCaseContext)) {
    for (const [index, target] of sentence.targets.entries()) {
      requireWord(sentence.sentence, target.surface, sentence.id)
      const reason = `„${target.label}“ steht im ${caseLabels[target.caseId]}, weil die Wortgruppe auf „${caseQuestions[target.caseId]}“ antwortet.`
      const spot = { surface: target.surface }
      tasks.push(task({
        id: `case-id-${sentence.id}-${index}`,
        area: 'cases',
        type: 'case-identify',
        typeLabel: 'Kasus bestimmen',
        difficulty: sentence.difficulty,
        tags: ['fall', target.caseId],
        prompt: sentence.difficulty === 1
          ? 'In welchem Kasus (Fall) steht die markierte Wortgruppe?'
          : 'Bestimme den Kasus der markierten Wortgruppe.',
        stimulus: sentence.sentence,
        target: spot,
        interaction: { kind: 'choose', layout: 'stack', options: caseOptions, correctId: caseLabels[target.caseId] },
        feedbackCorrect: `Richtig. ${reason}`,
        feedbackIncorrect: `Prüfe, welche Wortgruppe auf „${caseQuestions[target.caseId]}“ antwortet. ${reason}`,
      }))
      tasks.push(task({
        id: `case-question-${sentence.id}-${index}`,
        area: 'cases',
        type: 'case-question',
        typeLabel: 'Passende Frage',
        difficulty: sentence.difficulty,
        tags: ['fall', 'frage'],
        prompt: sentence.difficulty === 1
          ? 'Mit welcher Frage kannst du den Kasus (Fall) der markierten Wortgruppe bestimmen?'
          : 'Welche Kasusfrage passt zur markierten Wortgruppe?',
        stimulus: sentence.sentence,
        target: spot,
        interaction: { kind: 'choose', layout: 'stack', options: questionOptions, correctId: caseQuestions[target.caseId] },
        feedbackCorrect: `Richtig. ${reason}`,
        feedbackIncorrect: `Prüfe die Rolle der markierten Wortgruppe im Satz. ${reason}`,
      }))
    }
  }

  for (const paradigm of articleParadigms) {
    for (const caseId of caseIds) {
      for (const kind of ['def', 'indef'] as const) {
        const correct = paradigm.forms[caseId][kind]
        const forms = caseIds.map((id) => paradigm.forms[id][kind])
        const label = kind === 'def' ? 'bestimmt' : 'unbestimmt'
        const difficulty: Difficulty = caseId === 'nom' || caseId === 'akk' ? 1 : 2
        tasks.push(task({
          id: `case-article-${paradigm.noun}-${caseId}-${kind}`,
          area: 'cases',
          type: 'case-article',
          typeLabel: 'Artikel einsetzen',
          difficulty,
          tags: ['artikel', paradigm.gender, caseId],
          prompt: `Welche Form des ${label}en Artikels steht im ${withBridge(difficulty, 'Kasus', 'Fall')} ${caseLabels[caseId]}?`,
          stimulus: paradigm.noun,
          interaction: { kind: 'choose', layout: 'stack', options: options(forms), correctId: correct },
          feedbackCorrect: `Im ${caseLabels[caseId]} heißt es ${correct}.`,
          feedbackIncorrect: `Im ${caseLabels[caseId]} heißt es ${correct}.`,
        }))
      }
      if (caseId === 'nom') continue
      const target = paradigm.forms[caseId].def
      const from = paradigm.forms.nom.def
      tasks.push(task({
        id: `case-change-${paradigm.noun}-${caseId}`,
        area: 'cases',
        type: 'case-change',
        typeLabel: 'Artikel verändern',
        difficulty: 2,
        tags: ['artikel', 'wechsel'],
        prompt: `Setze „${from}“ in den Kasus ${caseLabels[caseId]}.`,
        interaction: { kind: 'input', correctAnswers: [target], placeholder: 'Form eingeben' },
        feedbackCorrect: `${from} heißt im ${caseLabels[caseId]} ${target}.`,
        feedbackIncorrect: `${from} heißt im ${caseLabels[caseId]} ${target}.`,
      }))
    }
  }

  for (const caseId of caseIds) {
    if (caseId === 'nom') continue
    tasks.push(task({
      id: `case-hund-${caseId}`,
      area: 'cases',
      type: 'case-change',
      typeLabel: 'Artikel verändern',
      difficulty: 2,
      tags: ['artikel', 'hund'],
      prompt: `Setze „der Hund“ in den Kasus ${caseLabels[caseId]}.`,
      interaction: { kind: 'input', correctAnswers: [hundParadigm[caseId]], placeholder: 'Form eingeben' },
      feedbackCorrect: `der Hund heißt im ${caseLabels[caseId]} ${hundParadigm[caseId]}.`,
      feedbackIncorrect: `der Hund heißt im ${caseLabels[caseId]} ${hundParadigm[caseId]}.`,
    }))
  }

  for (const paradigm of articleParadigms) {
    for (const caseId of caseIds) {
      const definite = paradigm.forms[caseId].def
      const indefinite = paradigm.forms[caseId].indef
      tasks.push(task({
        id: `case-kind-${paradigm.noun}-${caseId}`,
        area: 'cases',
        type: 'case-kind',
        typeLabel: 'Bestimmt oder unbestimmt',
        difficulty: 1,
        tags: ['artikel', 'art'],
        prompt: 'Welche Wortgruppe hat den unbestimmten Artikel?',
        interaction: { kind: 'choose', layout: 'pair', options: options([definite, indefinite]), correctId: indefinite },
        feedbackCorrect: `${indefinite} hat den unbestimmten Artikel. ${definite} hat den bestimmten Artikel.`,
        feedbackIncorrect: `${indefinite} hat den unbestimmten Artikel. ${definite} hat den bestimmten Artikel.`,
      }))
    }
  }

  for (const preposition of [...dativePrepositions, ...accusativePrepositions]) {
    const caseId: CaseId = dativePrepositions.includes(preposition as (typeof dativePrepositions)[number]) ? 'dat' : 'akk'
    tasks.push(task({
      id: `case-prep-${preposition}`,
      area: 'cases',
      type: 'case-preposition',
      typeLabel: 'Präposition und Kasus',
      difficulty: 2,
      tags: ['präposition', caseId],
      prompt: `Welchen Kasus verlangt „${preposition}“?`,
      interaction: { kind: 'choose', layout: 'pair', options: options(['Dativ', 'Akkusativ']), correctId: caseLabels[caseId] },
      feedbackCorrect: `Die Präposition „${preposition}“ verlangt den ${caseLabels[caseId]}.`,
      feedbackIncorrect: `Die Präposition „${preposition}“ verlangt den ${caseLabels[caseId]}.`,
    }))
  }

  for (const example of prepositionExamples) {
    requireWord(example.phrase, example.phrase.split(' ').at(-1) ?? example.phrase, example.phrase)
    tasks.push(task({
      id: `case-prep-phrase-${example.phrase}`,
      area: 'cases',
      type: 'case-preposition',
      typeLabel: 'Präposition und Kasus',
      difficulty: example.phrase === 'zum Arzt' ? 3 : 2,
      tags: ['präposition', example.caseId],
      prompt: 'In welchem Kasus steht diese Wortgruppe?',
      stimulus: example.phrase,
      interaction: { kind: 'choose', layout: 'stack', options: caseOptions, correctId: caseLabels[example.caseId] },
      feedbackCorrect: example.phrase === 'zum Arzt'
        ? 'zum Arzt ist die Kurzform von zu dem Arzt. zu verlangt den Dativ.'
        : `„${example.preposition}“ verlangt den ${caseLabels[example.caseId]}. Deshalb heißt es ${example.phrase}.`,
      feedbackIncorrect: example.phrase === 'zum Arzt'
        ? 'zum Arzt ist die Kurzform von zu dem Arzt. zu verlangt den Dativ.'
        : `„${example.preposition}“ verlangt den ${caseLabels[example.caseId]}. Deshalb heißt es ${example.phrase}.`,
    }))
  }

  tasks.push(task({
    id: 'case-frau-overlap',
    area: 'cases',
    type: 'case-bool',
    typeLabel: 'Richtig oder falsch',
    difficulty: 3,
    tags: ['artikel', 'feminin'],
    prompt: 'Stimmt diese Aussage?',
    stimulus: 'Beim bestimmten Artikel sind Genitiv und Dativ gleich: der Frau.',
    interaction: { kind: 'bool', correct: true },
    feedbackCorrect: 'Im Femininum lauten Genitiv und Dativ beim bestimmten Artikel beide der Frau.',
    feedbackIncorrect: 'Im Femininum lauten Genitiv und Dativ beim bestimmten Artikel beide der Frau.',
  }))

  return tasks
}

function gainsUmlaut(base: string, next: string): boolean {
  return ['ä', 'ö', 'ü'].some((mark) => next.includes(mark) && !base.includes(mark))
}

function stripMarks(value: string): string {
  return value.replaceAll('ä', 'a').replaceAll('ö', 'o').replaceAll('ü', 'u')
}

function addMarks(value: string): string {
  return value.replaceAll('a', 'ä').replaceAll('o', 'ö').replaceAll('u', 'ü')
}

export function buildAdjectiveTasks(): Task[] {
  const tasks: Task[] = []
  const degrees = [
    { key: 'positive' as const, label: 'Positiv' },
    { key: 'comparative' as const, label: 'Komparativ' },
    { key: 'superlative' as const, label: 'Superlativ' },
  ]
  for (const item of adjectives) {
    const forms = [item.positive, item.comparative, item.superlative]
    if (new Set(forms).size !== 3) throw new Error(`Formen nicht eindeutig: ${item.positive}`)
    for (const degree of degrees) {
      const form = item[degree.key]
      tasks.push(task({
        id: `adj-degree-${item.id}-${degree.key}`,
        area: 'adjectives',
        type: 'adj-degree',
        typeLabel: 'Komparation',
        difficulty: item.difficulty,
        tags: ['adjektiv', item.pattern],
        prompt: `In welcher Steigerungsstufe der ${withBridge(item.difficulty, 'Komparation', 'Steigerung')} steht „${form}“?`,
        stimulus: form,
        interaction: { kind: 'choose', layout: 'stack', options: options(['Positiv', 'Komparativ', 'Superlativ']), correctId: degree.label },
        feedbackCorrect: `${form} ist der ${degree.label} von ${item.positive}. Positiv ist die Grundform, Komparativ der Vergleich, Superlativ die höchste Stufe.`,
        feedbackIncorrect: `${form} ist der ${degree.label} von ${item.positive}. Positiv ist die Grundform, Komparativ der Vergleich, Superlativ die höchste Stufe.`,
      }))
    }
    tasks.push(task({
      id: `adj-comp-${item.id}`,
      area: 'adjectives',
      type: 'adj-comparative',
      typeLabel: 'Komparativ bilden',
      difficulty: item.difficulty,
      tags: ['adjektiv', 'komparativ'],
      prompt: `Bilde den ${withBridge(item.difficulty, 'Komparativ', '1. Steigerungsstufe')} von „${item.positive}“.`,
      interaction: { kind: 'input', correctAnswers: [item.comparative], placeholder: 'Komparativ eingeben' },
      feedbackCorrect: `Der Komparativ von ${item.positive} lautet ${item.comparative}.`,
      feedbackIncorrect: `Der Komparativ von ${item.positive} lautet ${item.comparative}.`,
    }))
    tasks.push(task({
      id: `adj-sup-${item.id}`,
      area: 'adjectives',
      type: 'adj-superlative',
      typeLabel: 'Superlativ bilden',
      difficulty: item.difficulty,
      tags: ['adjektiv', 'superlativ'],
      prompt: `Bilde den ${withBridge(item.difficulty, 'Superlativ', 'höchste Steigerungsstufe')} von „${item.positive}“.`,
      interaction: { kind: 'input', correctAnswers: [item.superlative], placeholder: 'Superlativ eingeben' },
      feedbackCorrect: `Der Superlativ von ${item.positive} lautet ${item.superlative}.`,
      feedbackIncorrect: `Der Superlativ von ${item.positive} lautet ${item.superlative}.`,
    }))
    tasks.push(task({
      id: `adj-order-${item.id}`,
      area: 'adjectives',
      type: 'adj-order',
      typeLabel: 'Alle drei Formen',
      difficulty: maxDifficulty(item.difficulty, 2),
      tags: ['adjektiv', 'reihenfolge'],
      prompt: 'Ordne die Komparation: Positiv, Komparativ, Superlativ.',
      stimulus: item.positive,
      interaction: {
        kind: 'order',
        items: forms.map((form) => ({ id: form, text: form })),
        correctIds: forms,
      },
      feedbackCorrect: `${item.positive}, ${item.comparative}, ${item.superlative}.`,
      feedbackIncorrect: `Die Reihenfolge ist ${item.positive}, ${item.comparative}, ${item.superlative}.`,
    }))
    const umlautChoices = distinct([
      item.comparative,
      stripMarks(item.comparative),
      addMarks(item.comparative),
      `${item.positive}er`,
      `${item.positive}ste`,
    ]).slice(0, 4)
    if (umlautChoices.length < 2 || !umlautChoices.includes(item.comparative)) {
      throw new Error(`Komparativ nicht unterscheidbar: ${item.positive}`)
    }
    tasks.push(task({
      id: `adj-umlaut-${item.id}`,
      area: 'adjectives',
      type: 'adj-umlaut',
      typeLabel: 'Komparativ wählen',
      difficulty: item.pattern === 'umlaut' || item.pattern === 'irregular' ? 2 : 1,
      tags: ['adjektiv', 'umlaut'],
      prompt: `Welche Komparativform von „${item.positive}“ ist richtig?`,
      interaction: { kind: 'choose', layout: 'stack', options: options(umlautChoices), correctId: item.comparative },
      feedbackCorrect: gainsUmlaut(item.positive, item.comparative)
        ? `Der Komparativ lautet ${item.comparative}. Der Stammvokal bekommt einen Umlaut.`
        : `Der Komparativ lautet ${item.comparative}. Der Stammvokal bleibt hier ohne neuen Umlaut.`,
      feedbackIncorrect: gainsUmlaut(item.positive, item.comparative)
        ? `Der Komparativ lautet ${item.comparative}. Der Stammvokal bekommt einen Umlaut.`
        : `Der Komparativ lautet ${item.comparative}. Der Stammvokal bleibt hier ohne neuen Umlaut.`,
    }))
    const irregular = item.pattern === 'irregular'
    const series = `${item.positive}, ${item.comparative}, ${item.superlative}`
    const seriesOptions = distinct([
      series,
      `${item.positive}, ${stripMarks(item.comparative)}er, am ${stripMarks(item.positive)}sten`,
      `${item.positive}, ${addMarks(item.positive)}er, am ${addMarks(item.positive)}sten`,
      `${item.comparative}, ${item.positive}, ${item.superlative}`,
      `${item.positive}, ${item.positive}, ${item.positive}`,
    ]).slice(0, 3)
    if (seriesOptions.filter((option) => option !== series).length < 1) {
      throw new Error(`Steigerung ohne Ablenkung: ${item.positive}`)
    }
    tasks.push(task({
      id: `adj-regular-${item.id}`,
      area: 'adjectives',
      type: 'adj-regular',
      typeLabel: 'Steigerung wählen',
      difficulty: irregular ? 3 : 2,
      tags: ['adjektiv', irregular ? 'unregelmäßig' : 'regelmäßig'],
      prompt: `Welche Steigerung von „${item.positive}“ ist richtig?`,
      interaction: {
        kind: 'choose',
        layout: 'stack',
        options: options(seriesOptions),
        correctId: series,
      },
      feedbackCorrect: irregular
        ? `${series} folgt nicht der einfachen Endung. Die Steigerung ist unregelmäßig.`
        : `${series} ist die passende Steigerung.`,
      feedbackIncorrect: irregular
        ? `${series} folgt nicht der einfachen Endung. Die Steigerung ist unregelmäßig.`
        : `${series} ist die passende Steigerung.`,
    }))
  }

  for (const item of comparisonSentences) {
    const gapped = item.sentence.replace(new RegExp(`(?<![\\p{L}])${item.connector}(?![\\p{L}])`, 'u'), '___')
    if (!gapped.includes('___')) throw new Error(`Vergleichswort fehlt: ${item.sentence}`)
    const same = item.connector === 'wie'
    tasks.push(task({
      id: `adj-compare-${item.id}`,
      area: 'adjectives',
      type: 'adj-als',
      typeLabel: 'Vergleichspartikel',
      difficulty: item.difficulty,
      tags: ['adjektiv', item.connector],
      prompt: item.difficulty === 1
        ? 'Ergänze das fehlende Vergleichswort: als oder wie? (als beim Unterschied, wie beim gleichen Maß)'
        : 'Ergänze das fehlende Vergleichswort.',
      stimulus: gapped,
      interaction: { kind: 'input', correctAnswers: [item.connector], placeholder: 'als oder wie' },
      feedbackCorrect: same
        ? 'Bei einem gleichen Vergleich steht wie: so … wie oder genauso … wie.'
        : 'Bei einem Unterschied steht als. Die Verbindung größer wie ist hier nicht richtig.',
      feedbackIncorrect: same
        ? 'Bei einem gleichen Vergleich steht wie: so … wie oder genauso … wie.'
        : 'Bei einem Unterschied steht als. Die Verbindung größer wie ist hier nicht richtig.',
    }))
  }

  for (const error of adjectiveErrors) {
    const missing = missingComparisonWord(error.faulty, error.correct)
    if (missing) {
      const gapped = error.correct.replace(new RegExp(`(?<![\\p{L}])${missing}(?![\\p{L}])`, 'u'), '___')
      tasks.push(task({
        id: `adj-fix-${error.id}`,
        area: 'adjectives',
        type: 'adj-fix',
        typeLabel: 'Fehlendes Wort ergänzen',
        difficulty: 3,
        tags: ['adjektiv', 'fehler', 'lücke'],
        prompt: 'Vervollständige den Satz.',
        stimulus: gapped,
        interaction: { kind: 'input', correctAnswers: [missing], placeholder: 'fehlendes Wort' },
        feedbackCorrect: `${error.note} Richtig ist: ${error.correct}`,
        feedbackIncorrect: `${error.note} Richtig ist: ${error.correct}`,
      }))
      tasks.push(task({
        id: `adj-tap-${error.id}`,
        area: 'adjectives',
        type: 'adj-gap',
        typeLabel: 'Fehlendes Wort ergänzen',
        difficulty: 3,
        tags: ['adjektiv', 'fehler', 'lücke'],
        prompt: 'Ergänze das fehlende Vergleichswort.',
        stimulus: gapped,
        interaction: { kind: 'input', correctAnswers: [missing], placeholder: 'fehlendes Wort' },
        feedbackCorrect: `${error.note} Richtig ist: ${error.correct}`,
        feedbackIncorrect: `${error.note} Richtig ist: ${error.correct}`,
      }))
      continue
    }
    const tokens = wordTokens(error.faulty)
    const errorIds = idsForWords(tokens, [error.error], error.id)
    tasks.push(task({
      id: `adj-fix-${error.id}`,
      area: 'adjectives',
      type: 'adj-fix',
      typeLabel: 'Fehler korrigieren',
      difficulty: 3,
      tags: ['adjektiv', 'fehler'],
      prompt: 'Welche Form ist korrekt?',
      interaction: { kind: 'choose', layout: 'pair', options: options([error.faulty, error.correct]), correctId: error.correct },
      feedbackCorrect: error.note,
      feedbackIncorrect: error.note,
    }))
    tasks.push(task({
      id: `adj-tap-${error.id}`,
      area: 'adjectives',
      type: 'adj-tap',
      typeLabel: 'Fehlerstelle antippen',
      difficulty: 3,
      tags: ['adjektiv', 'fehler'],
      prompt: 'Tippe die fehlerhafte Stelle an.',
      stimulus: error.faulty,
      interaction: { kind: 'mark', tokens, correctIds: errorIds, mode: 'single' },
      feedbackCorrect: `${error.note} Richtig ist: ${error.correct}`,
      feedbackIncorrect: `${error.note} Richtig ist: ${error.correct}`,
    }))
  }

  tasks.push(task({
    id: 'adj-noun-superlative',
    area: 'adjectives',
    type: 'adj-bool',
    typeLabel: 'Richtig oder falsch',
    difficulty: 3,
    tags: ['adjektiv', 'nomen'],
    prompt: 'Stimmt diese Aussage?',
    stimulus: 'Vor einem Substantiv heißt es: der schnellste Läufer. Ohne Substantiv heißt es: Er läuft am schnellsten.',
    interaction: { kind: 'bool', correct: true },
    feedbackCorrect: 'Ohne Substantiv steht am schnellsten. Vor einem Substantiv steht die Form mit Endung: der schnellste Läufer.',
    feedbackIncorrect: 'Ohne Substantiv steht am schnellsten. Vor einem Substantiv steht die Form mit Endung: der schnellste Läufer.',
  }))
  return tasks
}

function uniquePersons(forms: Record<Person, string>, form: string): Person[] {
  return persons.filter((person) => forms[person] === form)
}

const personLabels: Record<Person, string> = {
  ich: '1. Person Singular',
  du: '2. Person Singular',
  er: '3. Person Singular',
  wir: '1. Person Plural',
  ihr: '2. Person Plural',
  sie: '3. Person Plural',
}

function personContext(infinitive: string, person: Person, form: string): string {
  if (infinitive === 'sein') {
    const line: Record<Person, string> = {
      ich: 'Heute bin ich da.',
      du: 'Heute bist du da.',
      er: 'Mia ist da.',
      wir: 'Wir sind da.',
      ihr: 'Ihr seid da.',
      sie: 'Mia und Paul sind da.',
    }
    return line[person]
  }
  if (infinitive === 'haben') {
    const line: Record<Person, string> = {
      ich: 'Heute habe ich Zeit.',
      du: 'Heute hast du Zeit.',
      er: 'Mia hat Zeit.',
      wir: 'Wir haben Zeit.',
      ihr: 'Ihr habt Zeit.',
      sie: 'Mia und Paul haben Zeit.',
    }
    return line[person]
  }
  if (person === 'ich') return `Heute ${form} ich gerne.`
  if (person === 'du') return `Heute ${form} du gerne.`
  if (person === 'er') return `Mia ${form} gerne.`
  if (person === 'wir') return `Wir ${form} gerne.`
  if (person === 'ihr') return `Ihr ${form} gerne.`
  return `Mia und Paul ${form} gerne.`
}

function conjugationPrompt(infinitive: string, person: Person, difficulty: Difficulty, tense: 'Präsens' | 'Präteritum' = 'Präsens'): string {
  const label = personLabels[person]
  if (difficulty === 1) {
    const cue = person === 'sie' ? 'sie, Plural' : person
    return `Bilde die ${label} (${cue}) von „${infinitive}“ im ${tense}.`
  }
  return `Bilde die ${label} von „${infinitive}“ im ${tense}.`
}

function missingComparisonWord(faulty: string, correct: string): string | null {
  const faultyWords: string[] = faulty.match(/[\p{L}]+/gu) ?? []
  const correctWords: string[] = correct.match(/[\p{L}]+/gu) ?? []
  const added = correctWords.filter((word) => !faultyWords.includes(word))
  if (added.length !== 1) return null
  const missing = added[0]
  if (!missing) return null
  if (faultyWords.some((word) => !correctWords.includes(word))) return null
  return missing
}

const GAP_PERSON: Record<string, Person> = {
  Ich: 'ich',
  Du: 'du',
  Er: 'er',
  Wir: 'wir',
  Ihr: 'ihr',
  Mia: 'er',
  Ben: 'er',
  Hannah: 'er',
  Tim: 'er',
  Lukas: 'er',
  Felix: 'er',
  Jonas: 'er',
  Paul: 'er',
  Eva: 'er',
  Lea: 'er',
  Papa: 'er',
  'Mein Bruder': 'er',
  'Die Sonne': 'er',
  'Die Katze': 'er',
  'Mia und Paul': 'sie',
  'Die Kinder': 'sie',
  'Die Vögel': 'sie',
}

function gapPerson(before: string): Person {
  const person = GAP_PERSON[before]
  if (!person) throw new Error(`Person für Lückensatz fehlt: ${before}`)
  return person
}

export function buildVerbTasks(): Task[] {
  const tasks: Task[] = []
  const personOptions = options(persons.map((person) => personLabels[person]))
  for (const verb of verbParadigms) {
    for (const person of persons) {
      const form = verb.forms[person]
      const owners = uniquePersons(verb.forms, form)
      const contextual = owners.length > 1 || verb.difficulty >= 2
      const sentence = contextual ? personContext(verb.infinitive, person, form) : undefined
      if (sentence) requireWord(sentence, form, `${verb.infinitive}-${person}`)
      const personNote = [
        person === 'er' ? ' Die Form gilt ebenso für sie (Singular) und es.' : '',
        person === 'sie' ? ' „sie“ meint hier die Mehrzahl. Die Höflichkeitsform „Sie“ wird großgeschrieben.' : '',
      ].join('')
      tasks.push(task({
        id: `verb-person-${verb.infinitive}-${person}`,
        area: 'verbs',
        type: 'verb-person',
        typeLabel: 'Person und Numerus',
        difficulty: owners.length > 1 ? maxDifficulty(verb.difficulty, 2) : verb.difficulty,
        tags: ['verb', verb.pattern],
        prompt: contextual
          ? 'Bestimme Person und Numerus der markierten Personalform.'
          : `Bestimme Person und ${withBridge(verb.difficulty, 'Numerus', 'Singular oder Plural')} der Personalform „${form}“.`,
        stimulus: sentence ?? `${verb.infinitive}: ${form}`,
        target: sentence ? { surface: form } : undefined,
        interaction: { kind: 'choose', layout: 'stack', options: personOptions, correctId: personLabels[person] },
        feedbackCorrect: `${form} ist ${personLabels[person]}.${personNote}`,
        feedbackIncorrect: `${form} ist ${personLabels[person]}.${personNote}`,
      }))
      tasks.push(task({
        id: `verb-form-${verb.infinitive}-${person}`,
        area: 'verbs',
        type: 'verb-form',
        typeLabel: 'Konjugation',
        difficulty: verb.difficulty,
        tags: ['verb', 'präsens'],
        prompt: conjugationPrompt(verb.infinitive, person, verb.difficulty),
        stimulus: verb.infinitive,
        interaction: { kind: 'input', correctAnswers: [form], placeholder: 'Verbform eingeben' },
        feedbackCorrect: `${personLabels[person]}: ${form}. Das ist die Präsensform von ${verb.infinitive}.${personNote}`,
        feedbackIncorrect: `${personLabels[person]}: ${form}. Das ist die Präsensform von ${verb.infinitive}.${personNote}`,
      }))
    }
  }

  for (const gap of gapSentences) {
    const verb = verbParadigms.find((item) => item.infinitive === gap.infinitive)
    if (!verb) {
      tasks.push(task({
        id: `verb-lemma-${gap.id}`,
        area: 'verbs',
        type: 'verb-lemma',
        typeLabel: 'Infinitiv bestimmen',
        difficulty: gap.difficulty,
        tags: ['verb', 'grundform'],
        prompt: `Wie lautet der Infinitiv von „${gap.solution}“?`,
        stimulus: `${gap.before} ${gap.solution} ${gap.after}`,
        interaction: { kind: 'input', correctAnswers: [gap.infinitive], placeholder: 'Infinitiv eingeben' },
        feedbackCorrect: `${gap.solution} gehört zur Grundform ${gap.infinitive}.`,
        feedbackIncorrect: `${gap.solution} gehört zur Grundform ${gap.infinitive}.`,
      }))
      continue
    }
    const person = gapPerson(gap.before)
    tasks.push(task({
      id: `verb-gap-${gap.id}`,
      area: 'verbs',
      type: 'verb-gap',
      typeLabel: 'Verbform einsetzen',
      difficulty: gap.difficulty,
      tags: ['verb', 'lücke'],
      prompt: conjugationPrompt(gap.infinitive, person, gap.difficulty),
      stimulus: `${gap.before} ___ ${gap.after} (${gap.infinitive})`,
      interaction: { kind: 'input', correctAnswers: [gap.solution], placeholder: 'Verbform eingeben' },
      feedbackCorrect: `Richtig ist: ${gap.before} ${gap.solution} ${gap.after}`,
      feedbackIncorrect: `Das Verb ${gap.infinitive} steht hier als ${gap.solution}: ${gap.before} ${gap.solution} ${gap.after}`,
    }))
  }

  for (const item of preteriteForms) {
    const difficulty = item.infinitive === 'machen' ? 2 : 3
    tasks.push(task({
      id: `verb-past-${item.infinitive}`,
      area: 'verbs',
      type: 'verb-preterite',
      typeLabel: 'Präteritum bilden',
      difficulty,
      tags: ['verb', 'präteritum'],
      prompt: conjugationPrompt(item.infinitive, 'er', difficulty, 'Präteritum'),
      interaction: { kind: 'input', correctAnswers: [item.form], placeholder: 'Präteritum eingeben' },
      feedbackCorrect: `Die 3. Person Singular von ${item.infinitive} lautet im Präteritum ${item.form}.`,
      feedbackIncorrect: `Die 3. Person Singular von ${item.infinitive} lautet im Präteritum ${item.form}.`,
    }))
  }

  for (const item of participlePairs) {
    tasks.push(task({
      id: `verb-part-${item.infinitive}`,
      area: 'verbs',
      type: 'verb-participle',
      typeLabel: 'Partizip II bilden',
      difficulty: ['gehen', 'nehmen', 'sehen', 'studieren', 'probieren'].includes(item.infinitive) ? 3 : 2,
      tags: ['verb', 'partizip'],
      prompt: `Wie lautet das Partizip II von „${item.infinitive}“?`,
      interaction: { kind: 'input', correctAnswers: [item.participle], placeholder: 'Partizip II eingeben' },
      feedbackCorrect: `${item.infinitive} bildet das Partizip II ${item.participle}.`,
      feedbackIncorrect: `${item.infinitive} bildet das Partizip II ${item.participle}.`,
    }))
  }

  for (const item of perfectItems) {
    const tokens = wordTokens(item.sentence)
    const partIds = idsForWords(tokens, [item.auxiliaryForm, item.participle], item.id)
    tasks.push(task({
      id: `verb-aux-${item.id}`,
      area: 'verbs',
      type: 'verb-auxiliary',
      typeLabel: 'Hilfsverb wählen',
      difficulty: item.difficulty,
      tags: ['verb', 'perfekt', item.auxiliary],
      prompt: 'Mit haben oder mit sein?',
      stimulus: item.sentence,
      interaction: { kind: 'choose', layout: 'pair', options: options(['haben', 'sein']), correctId: item.auxiliary },
      feedbackCorrect: `„${item.auxiliaryForm}“ ist eine Form von ${item.auxiliary}. Zusammen mit dem Partizip II „${item.participle}“ steht der Satz im Perfekt.`,
      feedbackIncorrect: `„${item.auxiliaryForm}“ ist eine Form von ${item.auxiliary}. Zusammen mit dem Partizip II „${item.participle}“ steht der Satz im Perfekt.`,
    }))
    tasks.push(task({
      id: `verb-perfect-${item.id}`,
      area: 'verbs',
      type: 'verb-perfect',
      typeLabel: 'Perfekt bilden',
      difficulty: item.difficulty,
      tags: ['verb', 'perfekt'],
      prompt: 'Markiere Hilfsverb und Partizip II.',
      stimulus: item.sentence,
      interaction: { kind: 'mark', tokens, correctIds: partIds, mode: 'multi' },
      feedbackCorrect: `${item.auxiliaryForm} und ${item.participle} bilden zusammen das Perfekt.`,
      feedbackIncorrect: `Zum Perfekt gehören ${item.auxiliaryForm} und das Partizip II ${item.participle}.`,
    }))
  }
  return tasks
}

export function buildTenseTasks(): Task[] {
  const tasks: Task[] = []
  const labels = tenseIds.map((id) => tenseLabels[id])
  for (const pool of tensePools) {
    for (const tense of tenseIds) {
      const form = pool.forms[tense]
      const tokens = wordTokens(form.sentence)
      const partIds = idsForWords(tokens, form.parts, `${pool.id}-${tense}`)
      const hard = tense === 'plusquam' || tense === 'futur2'
      const difficulty = hard ? 3 : maxDifficulty(pool.difficulty, tense === 'praesens' || tense === 'praeteritum' ? 1 : 2)
      const group = form.parts.join(' ')
      const groupTarget = form.sentence.includes(group) ? { surface: group } : undefined
      tasks.push(task({
        id: `tense-id-${pool.id}-${tense}`,
        area: 'tenses',
        type: 'tense-identify',
        typeLabel: 'Tempus bestimmen',
        difficulty,
        tags: ['zeit', tense],
        prompt: difficulty === 1
          ? 'Bestimme das Tempus (Zeitform).'
          : groupTarget
            ? 'Bestimme das Tempus der markierten Verbgruppe.'
            : 'Bestimme das Tempus.',
        stimulus: form.sentence,
        target: groupTarget,
        interaction: { kind: 'choose', layout: 'stack', options: options(labels), correctId: tenseLabels[tense] },
        feedbackCorrect: tenseFeedback(tense, form.parts),
        feedbackIncorrect: tenseFeedback(tense, form.parts),
      }))
      tasks.push(task({
        id: `tense-parts-${pool.id}-${tense}`,
        area: 'tenses',
        type: 'tense-parts',
        typeLabel: 'Verbteile markieren',
        difficulty: hard ? 3 : 2,
        tags: ['zeit', 'verbteile'],
        prompt: 'Markiere die Verbgruppe.',
        stimulus: form.sentence,
        interaction: { kind: 'mark', tokens, correctIds: partIds, mode: 'multi' },
        feedbackCorrect: tenseFeedback(tense, form.parts),
        feedbackIncorrect: tenseFeedback(tense, form.parts),
      }))
      const optionTenses = [tense, ...tenseIds.filter((item) => item !== tense)].slice(0, 4)
      tasks.push(task({
        id: `tense-transform-${pool.id}-${tense}`,
        area: 'tenses',
        type: 'tense-transform',
        typeLabel: 'Satz umformen',
        difficulty: hard ? 3 : 2,
        tags: ['zeit', 'umformen'],
        prompt: `Setze den Satz ins ${tenseLabels[tense]}.`,
        interaction: {
          kind: 'choose',
          layout: 'stack',
          options: optionTenses.map((item) => ({ id: pool.forms[item].sentence, text: pool.forms[item].sentence })),
          correctId: form.sentence,
        },
        feedbackCorrect: tenseFeedback(tense, form.parts),
        feedbackIncorrect: tenseFeedback(tense, form.parts),
      }))
    }
    const timelineItems = timelineOrder.map((tense) => ({ id: pool.forms[tense].sentence, text: pool.forms[tense].sentence }))
    tasks.push(task({
      id: `tense-line-${pool.id}`,
      area: 'tenses',
      type: 'tense-line',
      typeLabel: 'Zeitstrahl',
      difficulty: 3,
      tags: ['zeit', 'zeitstrahl'],
      prompt: 'Ordne die Tempora: Plusquamperfekt, Präteritum, Präsens, Futur I.',
      stimulus: pool.verb,
      interaction: { kind: 'order', items: timelineItems, correctIds: timelineItems.map((item) => item.id) },
      feedbackCorrect: timelineOrder.map((tense) => `${timelineLabels[tense]}: ${pool.forms[tense].sentence}`).join(' '),
      feedbackIncorrect: `Zuerst ${pool.forms.plusquam.sentence} Dann ${pool.forms.praeteritum.sentence} Danach ${pool.forms.praesens.sentence} Zuletzt ${pool.forms.futur1.sentence}`,
    }))
  }

  for (const item of recognitionSentences) {
    tasks.push(task({
      id: `tense-read-${item.id}`,
      area: 'tenses',
      type: 'tense-identify',
      typeLabel: 'Tempus bestimmen',
      difficulty: item.difficulty,
      tags: ['zeit', item.tense],
      prompt: item.difficulty === 1 ? 'Bestimme das Tempus (Zeitform).' : 'Welche Tempusform liegt vor?',
      stimulus: item.sentence,
      interaction: { kind: 'choose', layout: 'stack', options: options(labels), correctId: tenseLabels[item.tense] },
      feedbackCorrect: `Der Satz steht im ${tenseLabels[item.tense]}.`,
      feedbackIncorrect: `Der Satz steht im ${tenseLabels[item.tense]}.`,
    }))
  }
  return tasks
}

function tenseFeedback(tense: (typeof tenseIds)[number], parts: readonly string[]): string {
  const marked = listWords(parts)
  if (tense === 'praesens') return `„${marked}“ zeigt das Präsens, also die Gegenwart. Mit einer Zeitangabe kann das Präsens auch Zukünftiges ausdrücken.`
  if (tense === 'praeteritum') return `„${marked}“ ist eine Präteritumform. Diese Zeitform ist typisch für Geschichten, Erzählungen und Berichte.`
  if (tense === 'perfekt') return `„${marked}“ besteht aus einer Form von haben oder sein und dem Partizip II. Der Satz steht deshalb im Perfekt.`
  if (tense === 'plusquam') return `„${marked}“ besteht aus hatte oder war und dem Partizip II. Das ist das Plusquamperfekt, die Vorvergangenheit.`
  if (tense === 'futur1') return `„${marked}“ besteht aus werden und dem Infinitiv. Der Satz steht im Futur I.`
  return `„${marked}“ besteht aus werden, dem Partizip II und haben oder sein. Das ist das Futur II, die vollendete Zukunft.`
}

function startPhrase(phrase: string): string {
  return phrase.charAt(0).toLocaleUpperCase('de') + phrase.slice(1)
}

function sentenceAnswers(...sentences: string[]): string[] {
  const answers = new Set<string>()
  for (const sentence of sentences) {
    const trimmed = sentence.trim()
    answers.add(trimmed)
    answers.add(trimmed.replace(/[.!?]$/u, ''))
  }
  return [...answers]
}

function tenseChoices(difficulty: Difficulty): VoiceTense[] {
  if (difficulty === 1) return ['praesens', 'praeteritum', 'perfekt', 'plusquam']
  if (difficulty === 2) return ['praesens', 'praeteritum', 'perfekt', 'plusquam', 'futur1']
  return [...voiceTenseIds]
}

function replaceOnce(sentence: string, word: string, replacement: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return sentence.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'u'), replacement)
}

function participleOf(parts: readonly string[]): string {
  return parts.find((part) => !['wird', 'werden', 'wurde', 'wurden', 'ist', 'sind', 'war', 'waren', 'worden', 'sein'].includes(part)) ?? parts[1] ?? parts[0] ?? ''
}

export function buildVoiceTasks(): Task[] {
  const tasks: Task[] = []
  for (const pair of voicePairs) {
    for (const part of pair.parts) requireWord(pair.passive, part, pair.id)
    requireWord(pair.passive, pair.passiveAgent, pair.id)
    requireWord(pair.active, pair.activeObject, pair.id)
    const tenseOptions = options(tenseChoices(pair.difficulty).map((id) => voiceTenseLabels[id]))
    const verbGroup = pair.parts.join(' ')
    const participle = participleOf(pair.parts)
    const auxiliary = pair.parts[0] ?? ''
    tasks.push(task({
      id: `voice-active-${pair.id}`,
      area: 'voice',
      type: 'voice-kind',
      typeLabel: pair.difficulty === 3 ? 'Genus verbi' : 'Aktiv oder Passiv',
      difficulty: pair.difficulty,
      tags: ['genus', 'aktiv'],
      prompt: pair.difficulty === 1
        ? 'Steht der Satz im Aktiv oder im Passiv (Genus verbi)?'
        : pair.difficulty === 2
          ? 'Bestimme das Genus verbi: Aktiv oder Passiv.'
          : 'Bestimme das Genus verbi.',
      stimulus: pair.active,
      interaction: { kind: 'choose', layout: 'pair', options: options(['Aktiv', 'Passiv']), correctId: 'Aktiv' },
      feedbackCorrect: 'Das Subjekt handelt selbst. Der Satz steht im Aktiv.',
      feedbackIncorrect: 'Das Subjekt handelt selbst. Der Satz steht im Aktiv.',
    }))
    tasks.push(task({
      id: `voice-passive-${pair.id}`,
      area: 'voice',
      type: 'voice-kind',
      typeLabel: pair.difficulty === 3 ? 'Genus verbi' : 'Aktiv oder Passiv',
      difficulty: pair.difficulty,
      tags: ['genus', 'passiv'],
      prompt: pair.difficulty === 1
        ? 'Steht der Satz im Aktiv oder im Passiv (Genus verbi)?'
        : pair.difficulty === 2
          ? 'Bestimme das Genus verbi: Aktiv oder Passiv.'
          : 'Bestimme das Genus verbi.',
      stimulus: pair.passive,
      interaction: { kind: 'choose', layout: 'pair', options: options(['Aktiv', 'Passiv']), correctId: 'Passiv' },
      feedbackCorrect: 'Die Handlung steht im Mittelpunkt. Der Satz steht im Passiv.',
      feedbackIncorrect: 'Die Handlung steht im Mittelpunkt. Der Satz steht im Passiv.',
    }))
    tasks.push(task({
      id: `voice-agent-${pair.id}`,
      area: 'voice',
      type: 'voice-agent',
      typeLabel: 'Handelnden bestimmen',
      difficulty: pair.difficulty,
      tags: ['genus', 'täter'],
      prompt: 'Wer führt die Handlung aus?',
      stimulus: pair.passive,
      interaction: { kind: 'choose', layout: 'pair', options: options([pair.agent, pair.patient]), correctId: pair.agent },
      feedbackCorrect: `Ausgeführt wird die Handlung von ${pair.agent}. Im Satz steht dafür „${pair.passiveAgent}“. ${pair.patient} ist das, worum es in der Handlung geht.`,
      feedbackIncorrect: `Ausgeführt wird die Handlung von ${pair.agent}. Im Satz steht dafür „${pair.passiveAgent}“. ${pair.patient} ist das, worum es in der Handlung geht.`,
    }))
    tasks.push(task({
      id: `voice-object-${pair.id}`,
      area: 'voice',
      type: 'voice-object',
      typeLabel: 'Objekt erkennen',
      difficulty: pair.difficulty,
      tags: ['genus', 'objekt'],
      prompt: pair.difficulty === 1 ? 'Welches Objekt steht im Aktivsatz?' : 'Welches Akkusativobjekt steht im Aktivsatz?',
      stimulus: pair.active,
      interaction: { kind: 'choose', layout: 'pair', options: options([pair.activeObject, pair.agent]), correctId: pair.activeObject },
      feedbackCorrect: `„${pair.activeObject}“ ist das Objekt. Im Passiv wird daraus das Subjekt: ${pair.passive}`,
      feedbackIncorrect: `„${pair.activeObject}“ ist das Objekt. Im Passiv wird daraus das Subjekt: ${pair.passive}`,
    }))
    tasks.push(task({
      id: `voice-to-passive-${pair.id}`,
      area: 'voice',
      type: 'voice-to-passive',
      typeLabel: 'Aktiv in Passiv',
      difficulty: pair.difficulty,
      tags: ['genus', 'umformen'],
      prompt: `Forme den Satz ins Passiv um. Beginne mit „${startPhrase(pair.patient)}“.`,
      stimulus: pair.active,
      interaction: {
        kind: 'input',
        correctAnswers: sentenceAnswers(pair.passive),
        placeholder: 'Passivsatz eingeben',
        optionalEndPunctuation: true,
      },
      feedbackCorrect: `Das Akkusativobjekt des Aktivsatzes wird im Passivsatz zum Subjekt. ${pair.passive}`,
      feedbackIncorrect: `Das Akkusativobjekt des Aktivsatzes wird im Passivsatz zum Subjekt. ${pair.passive}`,
    }))
    tasks.push(task({
      id: `voice-to-active-${pair.id}`,
      area: 'voice',
      type: 'voice-to-active',
      typeLabel: 'Passiv in Aktiv',
      difficulty: pair.difficulty,
      tags: ['genus', 'umformen'],
      prompt: `Forme den Satz ins Aktiv um. Beginne mit „${startPhrase(pair.agent)}“.`,
      stimulus: pair.passive,
      interaction: {
        kind: 'input',
        correctAnswers: sentenceAnswers(pair.active),
        placeholder: 'Aktivsatz eingeben',
        optionalEndPunctuation: true,
      },
      feedbackCorrect: `Im Aktiv handelt ${pair.agent} selbst: ${pair.active}`,
      feedbackIncorrect: `Im Aktiv handelt ${pair.agent} selbst: ${pair.active}`,
    }))
    if (pair.parts.length >= 3) {
      tasks.push(task({
        id: `voice-build-${pair.id}`,
        area: 'voice',
        type: 'voice-build',
        typeLabel: 'Passivform zusammensetzen',
        difficulty: 3,
        tags: ['genus', 'formen'],
        prompt: 'Ordne die Verbgruppe des Passivs.',
        stimulus: pair.passive,
        interaction: {
          kind: 'order',
          items: pair.parts.map((part, index) => ({ id: `${part}-${index}`, text: part })),
          correctIds: pair.parts.map((part, index) => `${part}-${index}`),
        },
        feedbackCorrect: `${verbGroup} ergibt die Passivform in: ${pair.passive}`,
        feedbackIncorrect: `Die Reihenfolge ist ${pair.parts.join(' – ')}.`,
      }))
    } else {
      tasks.push(task({
        id: `voice-build-${pair.id}`,
        area: 'voice',
        type: 'voice-build',
        typeLabel: 'Passivverbgruppe bilden',
        difficulty: pair.difficulty,
        tags: ['genus', 'formen'],
        prompt: 'Wie lautet die Verbgruppe des Passivs?',
        stimulus: pair.passive,
        interaction: { kind: 'input', correctAnswers: [verbGroup], placeholder: 'Verbgruppe eingeben' },
        feedbackCorrect: `Die Verbgruppe lautet ${verbGroup}.`,
        feedbackIncorrect: `Die Verbgruppe lautet ${verbGroup}.`,
      }))
    }
    tasks.push(task({
      id: `voice-form-${pair.id}`,
      area: 'voice',
      type: 'voice-form',
      typeLabel: 'Passivverbgruppe bilden',
      difficulty: pair.difficulty,
      tags: ['genus', 'formen'],
      prompt: `Bilde die Verbgruppe des Passivs im ${voiceTenseLabels[pair.tense].replace('Passiv ', '')}.`,
      stimulus: pair.active,
      interaction: { kind: 'input', correctAnswers: [verbGroup], placeholder: 'Verbgruppe eingeben' },
      feedbackCorrect: `Zum Aktivsatz gehört die Passivverbgruppe ${verbGroup}.`,
      feedbackIncorrect: `Zum Aktivsatz gehört die Passivverbgruppe ${verbGroup}.`,
    }))
    const markTokens = wordTokens(pair.passive)
    tasks.push(task({
      id: `voice-mark-${pair.id}`,
      area: 'voice',
      type: 'voice-mark',
      typeLabel: 'Passivverbgruppe markieren',
      difficulty: pair.difficulty,
      tags: ['genus', 'formen'],
      prompt: 'Markiere alle Teile der Passivverbgruppe.',
      stimulus: pair.passive,
      interaction: { kind: 'mark', tokens: markTokens, correctIds: idsForWords(markTokens, pair.parts, pair.id), mode: 'multi' },
      feedbackCorrect: `Die Passivverbgruppe besteht aus ${listWords(pair.parts)}.`,
      feedbackIncorrect: `Die Passivverbgruppe besteht aus ${listWords(pair.parts)}.`,
    }))
    tasks.push(task({
      id: `voice-aux-${pair.id}`,
      area: 'voice',
      type: 'voice-aux',
      typeLabel: 'Hilfsverb ergänzen',
      difficulty: pair.difficulty,
      tags: ['genus', 'formen'],
      prompt: 'Ergänze das Hilfsverb der Passivform.',
      stimulus: replaceOnce(pair.passive, auxiliary, '___'),
      interaction: { kind: 'input', correctAnswers: [auxiliary], placeholder: 'Hilfsverb eingeben' },
      feedbackCorrect: `Das Hilfsverb lautet ${auxiliary}. Vollständig: ${pair.passive}`,
      feedbackIncorrect: `Das Hilfsverb lautet ${auxiliary}. Vollständig: ${pair.passive}`,
    }))
    tasks.push(task({
      id: `voice-part-${pair.id}`,
      area: 'voice',
      type: 'voice-part',
      typeLabel: 'Partizip II ergänzen',
      difficulty: pair.difficulty,
      tags: ['genus', 'formen'],
      prompt: 'Ergänze das Partizip II der Passivform.',
      stimulus: replaceOnce(pair.passive, participle, '___'),
      interaction: { kind: 'input', correctAnswers: [participle], placeholder: 'Partizip II eingeben' },
      feedbackCorrect: `Das Partizip II lautet ${participle}. Vollständig: ${pair.passive}`,
      feedbackIncorrect: `Das Partizip II lautet ${participle}. Vollständig: ${pair.passive}`,
    }))
    tasks.push(task({
      id: `voice-tense-${pair.id}`,
      area: 'voice',
      type: 'voice-tense',
      typeLabel: 'Tempus im Passiv',
      difficulty: pair.difficulty,
      tags: ['genus', pair.tense],
      prompt: pair.difficulty === 1
        ? 'In welchem Tempus steht dieses Passiv?'
        : 'Bestimme das Tempus dieses Passivs.',
      stimulus: pair.passive,
      target: marked(pair.passive, verbGroup),
      interaction: { kind: 'choose', layout: 'stack', options: tenseOptions, correctId: voiceTenseLabels[pair.tense] },
      feedbackCorrect: `Die Form ${verbGroup} ist ${voiceTenseLabels[pair.tense]}.`,
      feedbackIncorrect: `Die Form ${verbGroup} ist ${voiceTenseLabels[pair.tense]}.`,
    }))
  }

  for (const part of voicePatternSentence.parts) requireWord(voicePatternSentence.sentence, part, 'futur2')
  tasks.push(task({
    id: 'voice-futur2',
    area: 'voice',
    type: 'voice-tense',
    typeLabel: 'Tempus im Passiv',
    difficulty: 3,
    tags: ['genus', 'futur2'],
    prompt: 'Bestimme das Tempus.',
    stimulus: voicePatternSentence.sentence,
    interaction: { kind: 'choose', layout: 'stack', options: options(voiceTenseIds.map((id) => voiceTenseLabels[id])), correctId: voiceTenseLabels.futur2 },
    feedbackCorrect: 'werden + Partizip II + worden sein bildet das Passiv Futur II.',
    feedbackIncorrect: 'werden + Partizip II + worden sein bildet das Passiv Futur II.',
  }))

  tasks.push(task({
    id: 'voice-form-geloest',
    area: 'voice',
    type: 'voice-form',
    typeLabel: 'Passivverbgruppe bilden',
    difficulty: 2,
    tags: ['genus', 'formen'],
    prompt: 'Wie lautet die Verbgruppe des Passivs im Präteritum?',
    stimulus: 'Die Aufgabe wurde vom Schüler gelöst.',
    interaction: { kind: 'input', correctAnswers: ['wurde gelöst'], placeholder: 'Verbgruppe eingeben' },
    feedbackCorrect: 'Die Verbgruppe lautet wurde gelöst.',
    feedbackIncorrect: 'Die Verbgruppe lautet wurde gelöst.',
  }))
  tasks.push(task({
    id: 'voice-to-active-felix',
    area: 'voice',
    type: 'voice-to-active',
    typeLabel: 'Passiv in Aktiv',
    difficulty: 2,
    tags: ['genus', 'umformen'],
    prompt: 'Forme den Satz ins Aktiv um. Beginne mit „Felix“.',
    stimulus: 'Das Spielzeug wurde von Felix repariert.',
    interaction: {
      kind: 'input',
      correctAnswers: sentenceAnswers('Felix reparierte das Spielzeug.'),
      placeholder: 'Aktivsatz eingeben',
      optionalEndPunctuation: true,
    },
    feedbackCorrect: 'Im Aktiv handelt Felix selbst: Felix reparierte das Spielzeug.',
    feedbackIncorrect: 'Im Aktiv handelt Felix selbst: Felix reparierte das Spielzeug.',
  }))
  tasks.push(task({
    id: 'voice-to-passive-mia',
    area: 'voice',
    type: 'voice-to-passive',
    typeLabel: 'Aktiv in Passiv',
    difficulty: 1,
    tags: ['genus', 'umformen'],
    prompt: 'Forme den Satz ins Passiv um. Beginne mit „Der Kuchen“.',
    stimulus: 'Mia backte den Kuchen.',
    interaction: {
      kind: 'input',
      correctAnswers: sentenceAnswers('Der Kuchen wurde von Mia gebacken.'),
      placeholder: 'Passivsatz eingeben',
      optionalEndPunctuation: true,
    },
    feedbackCorrect: 'Der Kuchen wurde von Mia gebacken.',
    feedbackIncorrect: 'Der Kuchen wurde von Mia gebacken.',
  }))
  tasks.push(task({
    id: 'voice-to-active-mia',
    area: 'voice',
    type: 'voice-to-active',
    typeLabel: 'Passiv in Aktiv',
    difficulty: 1,
    tags: ['genus', 'umformen'],
    prompt: 'Forme den Satz ins Aktiv um. Beginne mit „Mia“.',
    stimulus: 'Der Kuchen wurde von Mia gebacken.',
    interaction: {
      kind: 'input',
      correctAnswers: sentenceAnswers('Mia backte den Kuchen.'),
      placeholder: 'Aktivsatz eingeben',
      optionalEndPunctuation: true,
    },
    feedbackCorrect: 'Mia backte den Kuchen.',
    feedbackIncorrect: 'Mia backte den Kuchen.',
  }))
  tasks.push(task({
    id: 'voice-to-active-ben',
    area: 'voice',
    type: 'voice-to-active',
    typeLabel: 'Passiv in Aktiv',
    difficulty: 1,
    tags: ['genus', 'umformen'],
    prompt: 'Forme den Satz ins Aktiv um. Beginne mit „Ben“.',
    stimulus: 'Das Fenster wurde von Ben geöffnet.',
    interaction: {
      kind: 'input',
      correctAnswers: sentenceAnswers('Ben öffnete das Fenster.'),
      placeholder: 'Aktivsatz eingeben',
      optionalEndPunctuation: true,
    },
    feedbackCorrect: 'Ben öffnete das Fenster.',
    feedbackIncorrect: 'Ben öffnete das Fenster.',
  }))

  tasks.push(task({
    id: 'voice-agent-optional',
    area: 'voice',
    type: 'voice-bool',
    typeLabel: 'Richtig oder falsch',
    difficulty: 2,
    tags: ['genus', 'täter'],
    prompt: 'Stimmt diese Aussage?',
    stimulus: 'Der Täter kann im Passiv wegbleiben: Der Ball wird geschossen.',
    interaction: { kind: 'bool', correct: true },
    feedbackCorrect: '„Der Ball wird vom Jungen geschossen“ gibt den Täter an. „Der Ball wird geschossen“ lässt ihn weg.',
    feedbackIncorrect: '„Der Ball wird vom Jungen geschossen“ gibt den Täter an. „Der Ball wird geschossen“ lässt ihn weg.',
  }))

  for (const error of voiceErrors) {
    const tokens = wordTokens(error.faulty)
    tasks.push(task({
      id: `voice-fix-${error.id}`,
      area: 'voice',
      type: 'voice-fix',
      typeLabel: 'Fehler korrigieren',
      difficulty: 3,
      tags: ['genus', 'fehler'],
      prompt: 'Korrigiere den Passivsatz.',
      stimulus: error.faulty,
      interaction: {
        kind: 'input',
        correctAnswers: sentenceAnswers(error.correct),
        placeholder: 'korrigierten Satz eingeben',
        optionalEndPunctuation: true,
      },
      feedbackCorrect: error.note,
      feedbackIncorrect: error.note,
    }))
    tasks.push(task({
      id: `voice-tap-${error.id}`,
      area: 'voice',
      type: 'voice-tap',
      typeLabel: 'Fehlerstelle antippen',
      difficulty: 3,
      tags: ['genus', 'worden'],
      prompt: 'Tippe die fehlerhafte Stelle an.',
      stimulus: error.faulty,
      interaction: { kind: 'mark', tokens, correctIds: idsForWords(tokens, [error.error], error.id), mode: 'single' },
      feedbackCorrect: `${error.note} Richtig ist: ${error.correct}`,
      feedbackIncorrect: `${error.note} Richtig ist: ${error.correct}`,
    }))
  }
  return tasks
}

function mixedCapitalizationTokens(sentence: (typeof capitalizationSentences)[number]) {
  let flipped = 0
  const mixed = sentence.tokens.map((token, index) => {
    const lower = token.correct.charAt(0).toLocaleLowerCase('de') + token.correct.slice(1)
    const upper = token.correct.charAt(0).toLocaleUpperCase('de') + token.correct.slice(1)
    if (token.correct === upper) return { ...token, faulty: lower }
    if (token.correct === lower && upper !== lower && index > 0 && flipped < 2) {
      flipped += 1
      return { ...token, faulty: upper }
    }
    return { ...token, faulty: lower }
  })
  return mixed
}

function fusedSignal(sentence: string): string | null {
  const words = sentence.match(/[\p{L}]+/gu) ?? []
  return words.find((word) => ['am', 'im', 'beim', 'zum', 'zur', 'Am', 'Im', 'Beim', 'Zum', 'Zur'].includes(word)) ?? null
}

export function buildCapitalizationTasks(): Task[] {
  const tasks: Task[] = []
  for (const sentence of capitalizationSentences) {
    const mixed = sentence.toggle ? mixedCapitalizationTokens(sentence) : sentence.tokens
    const tokens = mixed.map((token, index) => ({ ...token, id: `${sentence.id}-${index}` }))
    const mixedFaulty = sentence.toggle ? renderToggle(mixed, 'faulty') : sentence.faultySentence
    if (sentence.toggle) {
      const renderedFaulty = renderToggle(sentence.tokens, 'faulty')
      const renderedCorrect = renderToggle(sentence.tokens, 'correct')
      if (renderedFaulty !== sentence.faultySentence) {
        throw new Error(`${sentence.id} fehlerhaft abweichend: ${renderedFaulty}`)
      }
      if (renderedCorrect !== sentence.correctSentence) {
        throw new Error(`${sentence.id} Lösung abweichend: ${renderedCorrect}`)
      }
    }
    if (sentence.toggle) {
      tasks.push(task({
        id: `cap-toggle-${sentence.id}`,
        area: 'capitalization',
        type: 'cap-toggle',
        typeLabel: 'Groß oder klein',
        difficulty: sentence.difficulty,
        tags: ['großschreibung', 'kleinschreibung'],
        prompt: 'Korrigiere die Groß- und Kleinschreibung. Tippe ein Wort an, um die Schreibweise zu wechseln.',
        interaction: { kind: 'toggle', tokens },
        feedbackCorrect: `So ist der Satz richtig: ${sentence.correctSentence}`,
        feedbackIncorrect: `So ist der Satz richtig: ${sentence.correctSentence}`,
      }))
    }
    tasks.push(task({
      id: `cap-compare-${sentence.id}`,
      area: 'capitalization',
      type: 'cap-compare',
      typeLabel: 'Satz korrigieren',
      difficulty: sentence.difficulty,
      tags: ['großschreibung', 'kleinschreibung', 'produktiv'],
      prompt: /(?:^|[^\p{L}])(?:Sie|Ihnen|Ihr)(?:[^\p{L}]|$)/u.test(sentence.correctSentence)
        ? 'Schreibe den Satz mit korrekter Groß- und Kleinschreibung. Achte auf die Höflichkeitsform.'
        : 'Schreibe den Satz mit korrekter Groß- und Kleinschreibung.',
      stimulus: mixedFaulty,
      interaction: {
        kind: 'input',
        correctAnswers: sentenceAnswers(sentence.correctSentence),
        placeholder: 'Satz eingeben',
        optionalEndPunctuation: true,
      },
      feedbackCorrect: /(?:^|[^\p{L}])(?:Sie|Ihnen|Ihr)(?:[^\p{L}]|$)/u.test(sentence.correctSentence)
        ? `Richtig ist: ${sentence.correctSentence} Die Höflichkeitsform wird großgeschrieben.`
        : `Richtig ist: ${sentence.correctSentence}`,
      feedbackIncorrect: /(?:^|[^\p{L}])(?:Sie|Ihnen|Ihr)(?:[^\p{L}]|$)/u.test(sentence.correctSentence)
        ? `Richtig ist: ${sentence.correctSentence} Die Höflichkeitsform wird großgeschrieben.`
        : `Richtig ist: ${sentence.correctSentence}`,
    }))
    const mixedTokens = wordTokens(mixedFaulty)
    const wronglyCapitalized = mixed
      .filter((token) => token.faulty !== token.correct && token.faulty.charAt(0) === token.faulty.charAt(0).toLocaleUpperCase('de') && token.correct.charAt(0) === token.correct.charAt(0).toLocaleLowerCase('de'))
      .map((token) => token.faulty)
    if (wronglyCapitalized.length > 0) {
      tasks.push(task({
        id: `cap-lower-${sentence.id}`,
        area: 'capitalization',
        type: 'cap-lower',
        typeLabel: 'Falsche Großschreibung finden',
        difficulty: sentence.difficulty,
        tags: ['kleinschreibung'],
        prompt: 'Markiere die Wörter, die fälschlich großgeschrieben sind.',
        stimulus: mixedFaulty,
        interaction: { kind: 'mark', tokens: mixedTokens, correctIds: idsForWords(mixedTokens, wronglyCapitalized, sentence.id), mode: 'multi' },
        feedbackCorrect: `Kleinschreiben musst du: ${listWords(wronglyCapitalized.map((word) => word.charAt(0).toLocaleLowerCase('de') + word.slice(1)))}. Richtig ist: ${sentence.correctSentence}`,
        feedbackIncorrect: `Kleinschreiben musst du: ${listWords(wronglyCapitalized.map((word) => word.charAt(0).toLocaleLowerCase('de') + word.slice(1)))}. Richtig ist: ${sentence.correctSentence}`,
      }))
    }
    const correctTokens = wordTokens(sentence.correctSentence)
    tasks.push(task({
      id: `cap-nouns-${sentence.id}`,
      area: 'capitalization',
      type: 'cap-nouns',
      typeLabel: 'Substantive markieren',
      difficulty: maxDifficulty(sentence.difficulty, 2),
      tags: ['großschreibung', 'nomen'],
      prompt: 'Markiere die Substantive (Nomen). Nicht jedes großgeschriebene Wort ist ein Substantiv.',
      stimulus: sentence.correctSentence,
      interaction: { kind: 'mark', tokens: correctTokens, correctIds: idsForWords(correctTokens, sentence.nouns, sentence.id), mode: 'multi' },
      feedbackCorrect: `Substantive in diesem Satz: ${listWords(sentence.nouns)}.`,
      feedbackIncorrect: `Substantive in diesem Satz: ${listWords(sentence.nouns)}. Wörter am Satzanfang können auch ohne Substantiv großstehen.`,
    }))
    const signal = fusedSignal(sentence.correctSentence)
    if (signal) {
      const distractors = (sentence.correctSentence.match(/[\p{L}]+/gu) ?? []).filter((word) => word !== signal).slice(0, 3)
      tasks.push(task({
        id: `cap-signal-${sentence.id}`,
        area: 'capitalization',
        type: 'cap-signal',
        typeLabel: 'Signalwort erkennen',
        difficulty: maxDifficulty(sentence.difficulty, 2),
        tags: ['großschreibung', 'signal'],
        prompt: 'Welches Signalwort kann anzeigen, dass danach ein Nomen folgt? am = an dem, im = in dem, beim = bei dem, zum = zu dem.',
        stimulus: sentence.correctSentence,
        interaction: { kind: 'choose', layout: 'stack', options: options([signal, ...distractors]), correctId: signal },
        feedbackCorrect: `„${signal}“ ist ein verschmolzener Artikel. Danach folgt oft ein Nomen.`,
        feedbackIncorrect: `„${signal}“ ist ein verschmolzener Artikel. Danach folgt oft ein Nomen.`,
      }))
    }
    for (const [index, token] of sentence.tokens.entries()) {
      if (!token.reason || token.correct.charAt(0) !== token.correct.charAt(0).toLocaleUpperCase('de')) continue
      const label = reasonLabels[token.reason]
      const extras = token.reason === 'sentence'
        ? [reasonLabels.noun, reasonLabels.weekday]
        : token.reason === 'weekday'
          ? [reasonLabels.sentence, reasonLabels.noun]
          : [reasonLabels.sentence, reasonLabels.noun, reasonLabels.name]
      tasks.push(task({
        id: `cap-reason-${sentence.id}-${index}`,
        area: 'capitalization',
        type: 'cap-reason',
        typeLabel: 'Grund der Großschreibung',
        difficulty: token.note ? 3 : sentence.difficulty,
        tags: ['großschreibung', token.reason],
        prompt: `Warum steht „${token.correct}“ groß?`,
        stimulus: sentence.correctSentence,
        target: marked(sentence.correctSentence, token.correct),
        interaction: { kind: 'choose', layout: 'stack', options: options([label, ...extras]), correctId: label },
        feedbackCorrect: token.note ?? `„${token.correct}“ steht groß, weil es als ${label} gilt.`,
        feedbackIncorrect: token.note ?? `„${token.correct}“ steht groß, weil es als ${label} gilt.`,
      }))
    }
  }

  const contrasts = [
    { id: 'essen', stimulus: 'Wir ___ heute gemeinsam im Garten.', answer: 'essen', other: 'Essen', note: 'essen ist hier das Verb und bleibt klein.' },
    { id: 'Essen', stimulus: 'Beim ___ sprechen wir über die lange Reise.', answer: 'Essen', other: 'essen', note: 'Nach beim steht das nominalisierte Verb Essen.' },
    { id: 'schwimmen', stimulus: 'Mia ___ jeden Dienstag im klaren See.', answer: 'schwimmt', other: 'Schwimmen', note: 'schwimmt ist das finite Verb und bleibt klein.' },
    { id: 'Schwimmen', stimulus: 'Beim ___ trägt Mia eine blaue Badekappe.', answer: 'Schwimmen', other: 'schwimmen', note: 'Nach beim steht das nominalisierte Verb Schwimmen.' },
    { id: 'lesen', stimulus: 'Die Kinder ___ jeden Abend ein Buch.', answer: 'lesen', other: 'Lesen', note: 'lesen ist hier das Verb und bleibt klein.' },
    { id: 'Lesen', stimulus: 'Nach dem ___ erzählen die Kinder die Geschichte.', answer: 'Lesen', other: 'lesen', note: 'Nach dem steht das nominalisierte Verb Lesen.' },
    { id: 'morgen', stimulus: '___ fahren wir früh mit dem Zug los.', answer: 'Morgen', other: 'morgen', note: 'Am Satzanfang steht Morgen groß. Gemeint ist der nächste Tag.' },
    { id: 'Morgen', stimulus: 'Am ___ fahren wir früh mit dem Zug los.', answer: 'Morgen', other: 'morgen', note: 'Nach am steht das Nomen Morgen.' },
  ]
  for (const item of contrasts) {
    tasks.push(task({
      id: `cap-contrast-${item.id}`,
      area: 'capitalization',
      type: 'cap-contrast',
      typeLabel: 'Verb oder Nominalisierung',
      difficulty: 3,
      tags: ['großschreibung', 'kleinschreibung', 'kontrast'],
      prompt: 'Setze die richtige Schreibweise ein.',
      stimulus: item.stimulus,
      interaction: { kind: 'input', correctAnswers: [item.answer], placeholder: 'Wort eingeben' },
      feedbackCorrect: item.note,
      feedbackIncorrect: item.note,
    }))
  }
  return tasks
}

export function buildSpellingTasks(): Task[] {
  const tasks: Task[] = []
  for (const pair of spellingPairs) {
    tasks.push(task({
      id: `spell-${pair.id}`,
      area: 'spelling',
      type: 'spell-choice',
      typeLabel: 'Schreibung wählen',
      difficulty: pair.difficulty,
      tags: ['rechtschreibung', pair.topic],
      prompt: 'Welche Schreibung ist richtig?',
      interaction: { kind: 'choose', layout: 'pair', options: options([pair.wrong, pair.correct]), correctId: pair.correct },
      feedbackCorrect: pair.note,
      feedbackIncorrect: `„${pair.wrong}“ ist nicht korrekt. ${pair.note}`,
    }))
    tasks.push(task({
      id: `spell-fix-${pair.id}`,
      area: 'spelling',
      type: 'spell-fix',
      typeLabel: 'Fehler korrigieren',
      difficulty: maxDifficulty(pair.difficulty, 2),
      tags: ['rechtschreibung', pair.topic, 'fehler'],
      prompt: 'Welche Schreibweise ist richtig?',
      interaction: { kind: 'choose', layout: 'pair', options: options([pair.wrong, pair.correct]), correctId: pair.correct },
      feedbackCorrect: pair.note,
      feedbackIncorrect: `„${pair.wrong}“ ist nicht korrekt. ${pair.note}`,
    }))
  }
  const groupLabels: Record<(typeof sWords)[number]['group'], string> = {
    ss: 'ss nach kurzem Vokal',
    'ß': 'ß nach langem Vokal oder Doppellaut',
    s: 's, durch Ableiten geprüft',
  }
  for (const item of sWords) {
    tasks.push(task({
      id: `spell-s-${item.word}`,
      area: 'spelling',
      type: 'spell-s',
      typeLabel: 's, ss oder ß',
      difficulty: item.group === 's' ? 3 : 2,
      tags: ['rechtschreibung', 's-ss-ß'],
      prompt: 'Welche Schreibung passt zu der Regel?',
      stimulus: item.word,
      interaction: { kind: 'choose', layout: 'stack', options: options(Object.values(groupLabels)), correctId: groupLabels[item.group] },
      feedbackCorrect: item.note,
      feedbackIncorrect: item.note,
    }))
  }
  for (const item of confusedWords) {
    const stimulus = item.correct === 'wider'
      ? item.sentence
      : item.sentence.replace(new RegExp(`(?<![\\p{L}])${item.correct}(?![\\p{L}])`, 'u'), '___')
    if (!stimulus.includes('___') && item.correct !== 'wider') {
      throw new Error(`Lücke fehlt: ${item.sentence}`)
    }
    tasks.push(task({
      id: `spell-confuse-${item.id}`,
      area: 'spelling',
      type: 'spell-confuse',
      typeLabel: 'Wörter unterscheiden',
      difficulty: 3,
      tags: ['rechtschreibung', item.topic],
      prompt: item.prompt,
      stimulus,
      interaction: { kind: 'choose', layout: 'pair', options: options(item.options), correctId: item.correct },
      feedbackCorrect: item.note,
      feedbackIncorrect: `${item.note} Richtig ist: ${item.sentence}`,
    }))
  }
  for (const item of commaSentences) {
    if (renderCommas(item.words, item.slots) !== item.solution) {
      throw new Error(`Komma abweichend: ${item.id} → ${renderCommas(item.words, item.slots)}`)
    }
    tasks.push(task({
      id: `spell-comma-${item.id}`,
      area: 'spelling',
      type: 'spell-comma',
      typeLabel: 'Kommas setzen',
      difficulty: item.difficulty,
      tags: ['rechtschreibung', 'komma'],
      prompt: 'Tippe hinter das Wort, nach dem ein Komma steht.',
      interaction: { kind: 'commas', words: item.words, correctSlots: item.slots },
      feedbackCorrect: `${item.note} ${item.solution}`,
      feedbackIncorrect: `${item.note} ${item.solution}`,
    }))
  }
  for (const item of syllableItems) {
    tasks.push(task({
      id: `spell-syllable-${item.word}`,
      area: 'spelling',
      type: 'spell-syllable',
      typeLabel: 'Silben ordnen',
      difficulty: item.parts.length > 2 ? 2 : 1,
      tags: ['rechtschreibung', 'silben'],
      prompt: 'Bringe die Silben in die richtige Reihenfolge.',
      stimulus: item.word,
      interaction: {
        kind: 'order',
        items: item.parts.map((part) => ({ id: part, text: part })),
        correctIds: [...item.parts],
      },
      feedbackCorrect: `${item.word} trennt man ${item.parts.join('-')}. Getrennt wird nach Sprechsilben. ch, ck und sch bleiben zusammen.`,
      feedbackIncorrect: `${item.word} trennt man ${item.parts.join('-')}. Bei mehreren Mitlauten wandert der letzte Mitlaut zur nächsten Silbe. ch, ck und sch werden nicht getrennt.`,
    }))
  }
  tasks.push(task({
    id: 'spell-ie-exception',
    area: 'spelling',
    type: 'spell-bool',
    typeLabel: 'Richtig oder falsch',
    difficulty: 2,
    tags: ['rechtschreibung', 'ie oder i'],
    prompt: 'Stimmt diese Aussage?',
    stimulus: 'Die Merkwörter mir, dir und Kino schreibt man ohne ie.',
    interaction: { kind: 'bool', correct: true },
    feedbackCorrect: 'mir, dir und Kino sind die genannten Ausnahmen ohne ie.',
    feedbackIncorrect: 'mir, dir und Kino sind die genannten Ausnahmen ohne ie.',
  }))
  tasks.push(task({
    id: 'spell-syllable-rule',
    area: 'spelling',
    type: 'spell-bool',
    typeLabel: 'Richtig oder falsch',
    difficulty: 2,
    tags: ['rechtschreibung', 'silben'],
    prompt: 'Stimmt diese Aussage?',
    stimulus: 'ch, ck und sch werden bei der Silbentrennung nicht auseinandergerissen.',
    interaction: { kind: 'bool', correct: true },
    feedbackCorrect: 'ch, ck und sch bleiben zusammen. Deshalb heißt es Ta-sche und Zu-cker.',
    feedbackIncorrect: 'ch, ck und sch bleiben zusammen. Deshalb heißt es Ta-sche und Zu-cker.',
  }))
  tasks.push(task({
    id: 'spell-comma-und',
    area: 'spelling',
    type: 'spell-bool',
    typeLabel: 'Richtig oder falsch',
    difficulty: 2,
    tags: ['rechtschreibung', 'komma'],
    prompt: 'Stimmt diese Aussage?',
    stimulus: 'In der Aufzählung „Äpfel, Birnen und Bananen“ steht vor und ein Komma.',
    interaction: { kind: 'bool', correct: false },
    feedbackCorrect: 'In dieser einfachen Aufzählung steht kein Komma vor und.',
    feedbackIncorrect: 'In dieser einfachen Aufzählung steht kein Komma vor und.',
  }))
  return tasks
}

const builders: Record<AreaId, () => Task[]> = {
  nouns: buildNounTasks,
  cases: buildCaseTasks,
  adjectives: buildAdjectiveTasks,
  verbs: buildVerbTasks,
  tenses: buildTenseTasks,
  voice: buildVoiceTasks,
  capitalization: buildCapitalizationTasks,
  spelling: buildSpellingTasks,
}

let cache: Task[] | null = null

export function allTasks(): Task[] {
  if (!cache) cache = (Object.keys(builders) as AreaId[]).flatMap((area) => builders[area]())
  return cache
}

export function tasksFor(area: AreaId): Task[] {
  return allTasks().filter((item) => item.area === area)
}
