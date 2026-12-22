export type NonNounClass = 'Verb' | 'Adjektiv' | 'Adverb' | 'Pronomen' | 'Artikel' | 'Präposition'

/** Eindeutige Nicht-Substantive, die in den Beispielsätzen vorkommen. Grenzfälle wie Morgen fehlen bewusst. */
export const NON_NOUN_LEXICON: Readonly<Record<string, NonNounClass>> = {
  der: 'Artikel',
  die: 'Artikel',
  das: 'Artikel',
  ein: 'Artikel',
  eine: 'Artikel',
  einen: 'Artikel',
  einem: 'Artikel',
  einer: 'Artikel',
  den: 'Artikel',
  dem: 'Artikel',
  des: 'Artikel',
  ich: 'Pronomen',
  du: 'Pronomen',
  er: 'Pronomen',
  wir: 'Pronomen',
  ihr: 'Pronomen',
  es: 'Pronomen',
  sich: 'Pronomen',
  mein: 'Pronomen',
  meine: 'Pronomen',
  dein: 'Pronomen',
  sein: 'Pronomen',
  seine: 'Pronomen',
  seinen: 'Pronomen',
  seinem: 'Pronomen',
  ihre: 'Pronomen',
  ihren: 'Pronomen',
  ihrem: 'Pronomen',
  unser: 'Pronomen',
  diese: 'Pronomen',
  dieser: 'Pronomen',
  dieses: 'Pronomen',
  viele: 'Pronomen',
  mehrere: 'Pronomen',
  in: 'Präposition',
  im: 'Präposition',
  an: 'Präposition',
  am: 'Präposition',
  auf: 'Präposition',
  über: 'Präposition',
  unter: 'Präposition',
  vor: 'Präposition',
  hinter: 'Präposition',
  neben: 'Präposition',
  durch: 'Präposition',
  für: 'Präposition',
  mit: 'Präposition',
  nach: 'Präposition',
  von: 'Präposition',
  vom: 'Präposition',
  zu: 'Präposition',
  zur: 'Präposition',
  zum: 'Präposition',
  bei: 'Präposition',
  beim: 'Präposition',
  aus: 'Präposition',
  trotz: 'Präposition',
  heute: 'Adverb',
  schnell: 'Adverb',
  später: 'Adverb',
  früh: 'Adverb',
  plötzlich: 'Adverb',
  gern: 'Adverb',
  gerne: 'Adverb',
  langsam: 'Adverb',
  bald: 'Adverb',
  jährlich: 'Adverb',
  sanft: 'Adverb',
  laut: 'Adverb',
  oft: 'Adverb',
  leise: 'Adverb',
  heftig: 'Adverb',
  tief: 'Adverb',
  manchmal: 'Adverb',
  weiter: 'Adverb',
  hinunter: 'Adverb',
  voraus: 'Adverb',
  auch: 'Adverb',
  abends: 'Adverb',
  hell: 'Adverb',
  besucht: 'Verb',
  trägt: 'Verb',
  wächst: 'Verb',
  liest: 'Verb',
  ist: 'Verb',
  schreibt: 'Verb',
  hilft: 'Verb',
  spielen: 'Verb',
  liebt: 'Verb',
  schläft: 'Verb',
  braucht: 'Verb',
  besuchen: 'Verb',
  steckt: 'Verb',
  beginnt: 'Verb',
  läuft: 'Verb',
  freuen: 'Verb',
  geben: 'Verb',
  fließt: 'Verb',
  fallen: 'Verb',
  verkauft: 'Verb',
  liegt: 'Verb',
  steht: 'Verb',
  repariert: 'Verb',
  treibt: 'Verb',
  motiviert: 'Verb',
  klopft: 'Verb',
  studiert: 'Verb',
  vergeht: 'Verb',
  bedeutet: 'Verb',
  trinkt: 'Verb',
  kreist: 'Verb',
  stehen: 'Verb',
  teilen: 'Verb',
  untersucht: 'Verb',
  geht: 'Verb',
  springt: 'Verb',
  führt: 'Verb',
  klingt: 'Verb',
  malt: 'Verb',
  sinkt: 'Verb',
  sucht: 'Verb',
  kann: 'Verb',
  belasten: 'Verb',
  landet: 'Verb',
  macht: 'Verb',
  sammelt: 'Verb',
  erzählt: 'Verb',
  löst: 'Verb',
  bringt: 'Verb',
  hat: 'Verb',
  streicht: 'Verb',
  übt: 'Verb',
  blüht: 'Verb',
  hält: 'Verb',
  machen: 'Verb',
  hallt: 'Verb',
  pflanzt: 'Verb',
  grenzt: 'Verb',
  bleibt: 'Verb',
  jagt: 'Verb',
  schenkt: 'Verb',
  summt: 'Verb',
  löscht: 'Verb',
  notiert: 'Verb',
  legt: 'Verb',
  trainiert: 'Verb',
  steuert: 'Verb',
  tobt: 'Verb',
  versteckt: 'Verb',
  spinnt: 'Verb',
  rollt: 'Verb',
  stärkt: 'Verb',
  leuchten: 'Verb',
  frisst: 'Verb',
  dröhnt: 'Verb',
  baut: 'Verb',
  heult: 'Verb',
  öffnet: 'Verb',
  organisiert: 'Verb',
  sagt: 'Verb',
  spannendes: 'Adjektiv',
  große: 'Adjektiv',
  wichtig: 'Adjektiv',
  alte: 'Adjektiv',
  schöne: 'Adjektiv',
  bunte: 'Adjektiv',
  frisches: 'Adjektiv',
  wichtiges: 'Adjektiv',
  hilfreich: 'Adjektiv',
  heiße: 'Adjektiv',
  bekannt: 'Adjektiv',
  verantwortungsvolle: 'Adjektiv',
  warme: 'Adjektiv',
  leichter: 'Adjektiv',
  heftige: 'Adjektiv',
  lange: 'Adjektiv',
  hohes: 'Adjektiv',
  traurig: 'Adjektiv',
  schweren: 'Adjektiv',
  niedersächsische: 'Adjektiv',
  ehrliche: 'Adjektiv',
  kleines: 'Adjektiv',
  anstrengenden: 'Adjektiv',
  berühmt: 'Adjektiv',
  freundlicher: 'Adjektiv',
  feines: 'Adjektiv',
}

const AMBIGUOUS = new Set(['morgen', 'recht', 'weg', 'laut', 'ernst'])

export interface RecognitionNegative {
  word: string
  wordClass: NonNounClass
}

function tokensOf(sentence: string): string[] {
  return sentence.match(/[\p{L}]+/gu) ?? []
}

function occurrences(sentence: string, word: string): number {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return sentence.match(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'gu'))?.length ?? 0
}

export function recognitionNegatives(
  sentence: string,
  nouns: readonly string[],
  existingTraps: readonly string[],
  limit = 2,
): RecognitionNegative[] {
  const nounSet = new Set(nouns.map((noun) => noun.toLocaleLowerCase('de')))
  const taken = new Set(existingTraps.map((trap) => trap.toLocaleLowerCase('de')))
  const found: RecognitionNegative[] = []
  const seenClass = new Set<NonNounClass>()
  const candidates: RecognitionNegative[] = []

  for (const token of tokensOf(sentence)) {
    const key = token.toLocaleLowerCase('de')
    if (nounSet.has(key) || taken.has(key) || AMBIGUOUS.has(key)) continue
    const wordClass = NON_NOUN_LEXICON[key]
    if (!wordClass) continue
    if (occurrences(sentence, token) !== 1) continue
    candidates.push({ word: token, wordClass })
  }

  const ranked = [...candidates].sort((left, right) => classRank(left.wordClass) - classRank(right.wordClass))
  for (const candidate of ranked) {
    if (found.length >= limit) break
    if (seenClass.has(candidate.wordClass) && found.length + 1 < limit && ranked.some((item) => !seenClass.has(item.wordClass) && !found.includes(item))) {
      continue
    }
    found.push(candidate)
    seenClass.add(candidate.wordClass)
    taken.add(candidate.word.toLocaleLowerCase('de'))
  }
  if (found.length < limit) {
    for (const candidate of ranked) {
      if (found.length >= limit) break
      if (found.some((item) => item.word === candidate.word)) continue
      found.push(candidate)
    }
  }
  return found
}

function classRank(wordClass: NonNounClass): number {
  return ['Verb', 'Adjektiv', 'Adverb', 'Pronomen', 'Artikel', 'Präposition'].indexOf(wordClass)
}

export function nonNounFeedback(word: string, wordClass: NonNounClass, sentence: string): string {
  const startsSentence = sentence.startsWith(word)
  if (startsSentence && word[0] === word[0]?.toLocaleUpperCase('de')) {
    return `„${word}“ steht hier groß, weil es am Satzanfang steht. Großschreibung allein macht es nicht zum Substantiv. Hier ist es ${articleFor(wordClass)}.`
  }
  return `„${word}“ ist hier ${articleFor(wordClass)}. Deshalb ist es kein Substantiv.`
}

function articleFor(wordClass: NonNounClass): string {
  if (wordClass === 'Verb') return 'ein Verb'
  if (wordClass === 'Adjektiv') return 'ein Adjektiv'
  if (wordClass === 'Adverb') return 'ein Adverb'
  if (wordClass === 'Pronomen') return 'ein Pronomen'
  if (wordClass === 'Artikel') return 'ein Artikel'
  return 'eine Präposition'
}
