import { capitalizationSentencesExtra } from './capitalization.extra'

export interface CapToken {
  faulty: string
  correct: string
  reason?: 'sentence' | 'noun' | 'weekday' | 'month' | 'season' | 'holiday' | 'language' | 'address' | 'name' | 'title'
  note?: string
  before?: string
  after?: string
}

export interface CapSentence {
  id: string
  difficulty: 1 | 2 | 3
  tokens: CapToken[]
  nouns: string[]
  faultySentence: string
  correctSentence: string
  toggle: boolean
}

export const reasonLabels = {
  sentence: 'Satzanfang',
  noun: 'Nomen',
  weekday: 'Wochentag',
  month: 'Monat',
  season: 'Jahreszeit',
  holiday: 'Feiertag',
  language: 'Sprache',
  address: 'Anrede',
  name: 'Eigenname',
  title: 'Werktitel',
} as const

function cap(
  id: string,
  difficulty: 1 | 2 | 3,
  tokens: CapToken[],
  nouns: string[],
  faultySentence: string,
  correctSentence: string,
  toggle = true,
): CapSentence {
  return { id, difficulty, tokens, nouns, faultySentence, correctSentence, toggle }
}

export function capFromSentence(
  id: string,
  difficulty: 1 | 2 | 3,
  correctSentence: string,
  nouns: string[],
  reasons: Partial<Record<string, CapToken['reason']>> = {},
  notes: Partial<Record<string, string>> = {},
  toggle = true,
): CapSentence {
  const rawTokens = correctSentence.match(/[„“"']?[\p{L}]+[“"']?[.!?]?|[^\s]/gu) ?? []
  const tokens: CapToken[] = []
  for (const raw of rawTokens) {
    const match = raw.match(/^([„“"']?)([\p{L}]+)([“"']?[.!?]?)$/u)
    if (!match) continue
    const before = match[1] || undefined
    const correct = match[2] ?? raw
    const after = match[3] || undefined
    const faulty = correct.charAt(0).toLocaleLowerCase('de') + correct.slice(1)
    const reason = reasons[correct] ?? (tokens.length === 0 ? 'sentence' : nouns.includes(correct) ? 'noun' : undefined)
    tokens.push({
      faulty,
      correct,
      ...(reason ? { reason } : {}),
      ...(notes[correct] ? { note: notes[correct] } : {}),
      ...(before ? { before } : {}),
      ...(after ? { after } : {}),
    })
  }
  const faultySentence = tokens
    .map((token) => `${token.before ?? ''}${token.faulty}${token.after ?? ''}`)
    .join(' ')
  return { id, difficulty, tokens, nouns, faultySentence, correctSentence, toggle }
}

export const capitalizationSentences: readonly CapSentence[] = [
  cap('k01', 1, [
    { faulty: 'der', correct: 'Der', reason: 'sentence' },
    { faulty: 'kleine', correct: 'kleine' },
    { faulty: 'hund', correct: 'Hund', reason: 'noun' },
    { faulty: 'schläft', correct: 'schläft' },
    { faulty: 'im', correct: 'im' },
    { faulty: 'warmen', correct: 'warmen' },
    { faulty: 'garten', correct: 'Garten', reason: 'noun', after: '.' },
  ], ['Hund', 'Garten'], 'der kleine hund schläft im warmen garten.', 'Der kleine Hund schläft im warmen Garten.'),
  cap('k02', 2, [
    { faulty: 'heute', correct: 'Heute', reason: 'sentence', note: 'Heute ist kein Nomen. Es steht nur am Satzanfang groß.' },
    { faulty: 'besucht', correct: 'besucht' },
    { faulty: 'lena', correct: 'Lena', reason: 'name' },
    { faulty: 'ihre', correct: 'ihre' },
    { faulty: 'nette', correct: 'nette' },
    { faulty: 'freundin', correct: 'Freundin', reason: 'noun', after: '.' },
  ], ['Lena', 'Freundin'], 'heute besucht lena ihre nette freundin.', 'Heute besucht Lena ihre nette Freundin.'),
  cap('k03', 2, [
    { faulty: 'am', correct: 'Am', reason: 'sentence' },
    { faulty: 'montag', correct: 'Montag', reason: 'weekday' },
    { faulty: 'beginnt', correct: 'beginnt' },
    { faulty: 'die', correct: 'die' },
    { faulty: 'schule', correct: 'Schule', reason: 'noun' },
    { faulty: 'wieder', correct: 'wieder', after: '.' },
  ], ['Montag', 'Schule'], 'am montag beginnt die schule wieder.', 'Am Montag beginnt die Schule wieder.'),
  cap('k04', 2, [
    { faulty: 'im', correct: 'Im', reason: 'sentence' },
    { faulty: 'sommer', correct: 'Sommer', reason: 'season' },
    { faulty: 'fahren', correct: 'fahren' },
    { faulty: 'wir', correct: 'wir' },
    { faulty: 'nach', correct: 'nach' },
    { faulty: 'berlin', correct: 'Berlin', reason: 'name', after: '.' },
  ], ['Sommer', 'Berlin'], 'im sommer fahren wir nach berlin.', 'Im Sommer fahren wir nach Berlin.'),
  cap('k05', 2, [
    { faulty: 'mein', correct: 'Mein', reason: 'sentence' },
    { faulty: 'älterer', correct: 'älterer' },
    { faulty: 'bruder', correct: 'Bruder', reason: 'noun' },
    { faulty: 'lernt', correct: 'lernt' },
    { faulty: 'fleißig', correct: 'fleißig' },
    { faulty: 'englisch', correct: 'Englisch', reason: 'language', after: '.' },
  ], ['Bruder', 'Englisch'], 'mein älterer bruder lernt fleißig englisch.', 'Mein älterer Bruder lernt fleißig Englisch.'),
  cap('k06', 2, [
    { faulty: 'frau', correct: 'Frau', reason: 'address', note: 'Frau steht als Anrede groß.' },
    { faulty: 'kaya', correct: 'Kaya', reason: 'name' },
    { faulty: 'unterrichtet', correct: 'unterrichtet' },
    { faulty: 'deutsch', correct: 'Deutsch', reason: 'language' },
    { faulty: 'in', correct: 'in' },
    { faulty: 'der', correct: 'der' },
    { faulty: 'hellen', correct: 'hellen' },
    { faulty: 'klasse', correct: 'Klasse', reason: 'noun', after: '.' },
  ], ['Frau', 'Kaya', 'Deutsch', 'Klasse'], 'frau kaya unterrichtet deutsch in der hellen klasse.', 'Frau Kaya unterrichtet Deutsch in der hellen Klasse.'),
  cap('k07', 2, [
    { faulty: 'der', correct: 'Der', reason: 'sentence' },
    { faulty: 'rhein', correct: 'Rhein', reason: 'name' },
    { faulty: 'fließt', correct: 'fließt' },
    { faulty: 'durch', correct: 'durch' },
    { faulty: 'deutschland', correct: 'Deutschland', reason: 'name' },
    { faulty: 'und', correct: 'und' },
    { faulty: 'weiter', correct: 'weiter' },
    { faulty: 'nach', correct: 'nach' },
    { faulty: 'norden', correct: 'Norden', reason: 'noun', after: '.' },
  ], ['Rhein', 'Deutschland', 'Norden'], 'der rhein fließt durch deutschland und weiter nach norden.', 'Der Rhein fließt durch Deutschland und weiter nach Norden.'),
  cap('k08', 3, [
    { faulty: 'mein', correct: 'Mein', reason: 'sentence' },
    { faulty: 'freund', correct: 'Freund', reason: 'noun' },
    { faulty: 'liest', correct: 'liest' },
    { faulty: 'der', correct: 'Der', reason: 'title' },
    { faulty: 'kleine', correct: 'kleine' },
    { faulty: 'prinz', correct: 'Prinz', reason: 'title' },
  ], ['Freund', 'Prinz'], 'mein freund liest der kleine prinz.', 'Mein Freund liest „Der kleine Prinz“.', false),
  cap('k09', 3, [
    { faulty: 'ich', correct: 'Ich', reason: 'sentence' },
    { faulty: 'wünsche', correct: 'wünsche' },
    { faulty: 'ihnen', correct: 'Ihnen', reason: 'address', note: 'Ihnen ist eine höfliche Anrede und wird großgeschrieben. Es ist kein Nomen.' },
    { faulty: 'einen', correct: 'einen' },
    { faulty: 'schönen', correct: 'schönen' },
    { faulty: 'tag', correct: 'Tag', reason: 'noun', after: '.' },
  ], ['Tag'], 'ich wünsche ihnen einen schönen tag.', 'Ich wünsche Ihnen einen schönen Tag.'),
  cap('k10', 1, [
    { faulty: 'der', correct: 'Der', reason: 'sentence' },
    { faulty: 'neue', correct: 'neue' },
    { faulty: 'lehrer', correct: 'Lehrer', reason: 'noun' },
    { faulty: 'erklärt', correct: 'erklärt' },
    { faulty: 'die', correct: 'die' },
    { faulty: 'schwere', correct: 'schwere' },
    { faulty: 'aufgabe', correct: 'Aufgabe', reason: 'noun', after: '.' },
  ], ['Lehrer', 'Aufgabe'], 'der neue lehrer erklärt die schwere aufgabe.', 'Der neue Lehrer erklärt die schwere Aufgabe.'),
  cap('k11', 3, [
    { faulty: 'schnell', correct: 'Schnell', reason: 'sentence', note: 'Schnell ist kein Nomen. Es steht nur am Satzanfang groß.' },
    { faulty: 'läuft', correct: 'läuft' },
    { faulty: 'der', correct: 'der' },
    { faulty: 'hund', correct: 'Hund', reason: 'noun' },
    { faulty: 'nach', correct: 'nach' },
    { faulty: 'hause', correct: 'Hause', reason: 'noun', after: '.' },
  ], ['Hund', 'Hause'], 'schnell läuft der hund nach hause.', 'Schnell läuft der Hund nach Hause.'),
  cap('k12', 2, [
    { faulty: 'die', correct: 'Die', reason: 'sentence' },
    { faulty: 'kinder', correct: 'Kinder', reason: 'noun' },
    { faulty: 'spielen', correct: 'spielen' },
    { faulty: 'am', correct: 'am' },
    { faulty: 'freitag', correct: 'Freitag', reason: 'weekday' },
    { faulty: 'im', correct: 'im' },
    { faulty: 'park', correct: 'Park', reason: 'noun' },
    { faulty: 'neben', correct: 'neben' },
    { faulty: 'der', correct: 'der' },
    { faulty: 'schule', correct: 'Schule', reason: 'noun', after: '.' },
  ], ['Kinder', 'Freitag', 'Park', 'Schule'], 'die kinder spielen am freitag im park neben der schule.', 'Die Kinder spielen am Freitag im Park neben der Schule.'),
  cap('k13', 2, [
    { faulty: 'ostern', correct: 'Ostern', reason: 'holiday', note: 'Feiertage schreibt man groß. Ostern steht hier außerdem am Satzanfang.' },
    { faulty: 'besuchen', correct: 'besuchen' },
    { faulty: 'wir', correct: 'wir' },
    { faulty: 'unsere', correct: 'unsere' },
    { faulty: 'großeltern', correct: 'Großeltern', reason: 'noun' },
    { faulty: 'im', correct: 'im' },
    { faulty: 'alten', correct: 'alten' },
    { faulty: 'haus', correct: 'Haus', reason: 'noun', after: '.' },
  ], ['Ostern', 'Großeltern', 'Haus'], 'ostern besuchen wir unsere großeltern im alten haus.', 'Ostern besuchen wir unsere Großeltern im alten Haus.'),
  cap('k14', 2, [
    { faulty: 'im', correct: 'Im', reason: 'sentence' },
    { faulty: 'mai', correct: 'Mai', reason: 'month' },
    { faulty: 'blühen', correct: 'blühen' },
    { faulty: 'viele', correct: 'viele' },
    { faulty: 'pflanzen', correct: 'Pflanzen', reason: 'noun' },
    { faulty: 'im', correct: 'im' },
    { faulty: 'sonnigen', correct: 'sonnigen' },
    { faulty: 'garten', correct: 'Garten', reason: 'noun', after: '.' },
  ], ['Mai', 'Pflanzen', 'Garten'], 'im mai blühen viele pflanzen im sonnigen garten.', 'Im Mai blühen viele Pflanzen im sonnigen Garten.'),
  cap('k15', 2, [
    { faulty: 'der', correct: 'Der', reason: 'sentence' },
    { faulty: 'winter', correct: 'Winter', reason: 'season' },
    { faulty: 'beginnt', correct: 'beginnt' },
    { faulty: 'im', correct: 'im' },
    { faulty: 'dezember', correct: 'Dezember', reason: 'month' },
    { faulty: 'mit', correct: 'mit' },
    { faulty: 'kaltem', correct: 'kaltem' },
    { faulty: 'wetter', correct: 'Wetter', reason: 'noun', after: '.' },
  ], ['Winter', 'Dezember', 'Wetter'], 'der winter beginnt im dezember mit kaltem wetter.', 'Der Winter beginnt im Dezember mit kaltem Wetter.'),
  cap('k16', 3, [
    { faulty: 'montags', correct: 'Montags', reason: 'sentence', note: 'Montags wird hier nur wegen des Satzanfangs großgeschrieben. Der Wochentag Montag bleibt davon verschieden.' },
    { faulty: 'fährt', correct: 'fährt' },
    { faulty: 'ben', correct: 'Ben', reason: 'name' },
    { faulty: 'mit', correct: 'mit' },
    { faulty: 'dem', correct: 'dem' },
    { faulty: 'bus', correct: 'Bus', reason: 'noun', after: '.' },
  ], ['Ben', 'Bus'], 'montags fährt ben mit dem bus.', 'Montags fährt Ben mit dem Bus.'),
  cap('k17', 3, [
    { faulty: 'abends', correct: 'Abends', reason: 'sentence', note: 'Abends steht nur am Satzanfang groß. Sonst schreibt man abends klein.' },
    { faulty: 'liest', correct: 'liest' },
    { faulty: 'mia', correct: 'Mia', reason: 'name' },
    { faulty: 'häufig', correct: 'häufig' },
    { faulty: 'ein', correct: 'ein' },
    { faulty: 'buch', correct: 'Buch', reason: 'noun', after: '.' },
  ], ['Mia', 'Buch'], 'abends liest mia häufig ein buch.', 'Abends liest Mia häufig ein Buch.'),
  cap('k18', 3, [
    { faulty: 'das', correct: 'Das', reason: 'sentence' },
    { faulty: 'deutsche', correct: 'deutsche', note: 'Adjektive von Sprachen schreibt man klein: deutsche.' },
    { faulty: 'brot', correct: 'Brot', reason: 'noun' },
    { faulty: 'schmeckt', correct: 'schmeckt' },
    { faulty: 'ihm', correct: 'ihm' },
    { faulty: 'gut', correct: 'gut', after: '.' },
  ], ['Brot'], 'das deutsche brot schmeckt ihm gut.', 'Das deutsche Brot schmeckt ihm gut.'),
  cap('k19', 2, [
    { faulty: 'herr', correct: 'Herr', reason: 'address' },
    { faulty: 'müller', correct: 'Müller', reason: 'name' },
    { faulty: 'fährt', correct: 'fährt' },
    { faulty: 'nach', correct: 'nach' },
    { faulty: 'münchen', correct: 'München', reason: 'name' },
    { faulty: 'zum', correct: 'zum' },
    { faulty: 'großen', correct: 'großen' },
    { faulty: 'bahnhof', correct: 'Bahnhof', reason: 'noun', after: '.' },
  ], ['Herr', 'Müller', 'München', 'Bahnhof'], 'herr müller fährt nach münchen zum großen bahnhof.', 'Herr Müller fährt nach München zum großen Bahnhof.'),
  cap('k20', 2, [
    { faulty: 'die', correct: 'Die', reason: 'sentence' },
    { faulty: 'zugspitze', correct: 'Zugspitze', reason: 'name' },
    { faulty: 'liegt', correct: 'liegt' },
    { faulty: 'in', correct: 'in' },
    { faulty: 'den', correct: 'den' },
    { faulty: 'alpen', correct: 'Alpen', reason: 'name', after: '.' },
  ], ['Zugspitze', 'Alpen'], 'die zugspitze liegt in den alpen.', 'Die Zugspitze liegt in den Alpen.'),
  cap('k21', 1, [
    { faulty: 'die', correct: 'Die', reason: 'sentence' },
    { faulty: 'warme', correct: 'warme' },
    { faulty: 'sonne', correct: 'Sonne', reason: 'noun' },
    { faulty: 'scheint', correct: 'scheint' },
    { faulty: 'über', correct: 'über' },
    { faulty: 'dem', correct: 'dem' },
    { faulty: 'ruhigen', correct: 'ruhigen' },
    { faulty: 'meer', correct: 'Meer', reason: 'noun', after: '.' },
  ], ['Sonne', 'Meer'], 'die warme sonne scheint über dem ruhigen meer.', 'Die warme Sonne scheint über dem ruhigen Meer.'),
  cap('k22', 2, [
    { faulty: 'am', correct: 'Am', reason: 'sentence' },
    { faulty: 'freitag', correct: 'Freitag', reason: 'weekday' },
    { faulty: 'besucht', correct: 'besucht' },
    { faulty: 'oma', correct: 'Oma', reason: 'noun' },
    { faulty: 'die', correct: 'die' },
    { faulty: 'neue', correct: 'neue' },
    { faulty: 'schule', correct: 'Schule', reason: 'noun', after: '.' },
  ], ['Freitag', 'Oma', 'Schule'], 'am freitag besucht oma die neue schule.', 'Am Freitag besucht Oma die neue Schule.'),
  cap('k23', 3, [
    { faulty: 'morgens', correct: 'Morgens', reason: 'sentence', note: 'morgens ist adverbial und steht nur am Satzanfang groß.' },
    { faulty: 'trinkt', correct: 'trinkt' },
    { faulty: 'paul', correct: 'Paul', reason: 'name' },
    { faulty: 'heißen', correct: 'heißen' },
    { faulty: 'tee', correct: 'Tee', reason: 'noun' },
    { faulty: 'in', correct: 'in' },
    { faulty: 'der', correct: 'der' },
    { faulty: 'küche', correct: 'Küche', reason: 'noun', after: '.' },
  ], ['Paul', 'Tee', 'Küche'], 'morgens trinkt paul heißen tee in der küche.', 'Morgens trinkt Paul heißen Tee in der Küche.'),
  ...capitalizationSentencesExtra,
]
