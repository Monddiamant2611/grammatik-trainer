import type { CaseSentence } from './cases'

const ARTICLE = /\b(der|die|das|dem|den|des|ein|eine|einem|einen|einer|eines)\b/giu
const PRONOUN = /\b(ich|du|er|sie|es|wir|ihr|mir|dir|ihm|uns|euch|mich|dich|ihnen)\b/giu
const ARTICLE_WORD = /^(der|die|das|dem|den|des|ein|eine|einem|einen|einer|eines)$/i

/** Zählt Kasusträger: Artikelwortgruppen, Pronomen und Eigennamen. */
export function caseGroupCount(sentence: string): number {
  const articles = sentence.match(ARTICLE)?.length ?? 0
  const pronouns = sentence.match(PRONOUN)?.length ?? 0
  const names = [...sentence.matchAll(/\b([A-ZÄÖÜ][a-zäöü]+)\b/g)]
    .map((match) => match[1] ?? '')
    .filter((word) => word.length > 0 && !ARTICLE_WORD.test(word))
    .filter((word) => !new RegExp(`\\b(?:der|die|das|dem|den|des|ein|eine|einem|einen|einer|eines)\\s+${word}\\b`, 'iu').test(sentence))
  return articles + pronouns + names.length
}

/** Redaktionelle Kontextsätze. Zielphrase, Kasus und Aufgaben-ID bleiben unverändert. */
const EDITORIAL_CASE_SENTENCES: Record<string, string> = {
  c01: 'Der Hund schläft, während das Kind den Ball holt.',
  c05: 'Die Katze folgt dem Kind, das einen Ball trägt.',
  c12: 'Das Dach des Hauses ist beschädigt, deshalb ruft der Besitzer einen Handwerker.',
  c13: 'Der Arzt untersucht den Patienten und erklärt der Mutter den Befund.',
  c16: 'Der Vogel singt, während das Kind das Fenster öffnet.',
  c19: 'Das Fell des Hundes ist weich, und das Kind streichelt den Rücken.',
  c25: 'Die Sonne scheint und erwärmt die Erde.',
  c26: 'Ben besucht seinen Onkel und bringt ihm einen Kuchen.',
  c27: 'Der Schlüssel der Tür fehlt, deshalb sucht der Hausmeister den Ersatzschlüssel.',
  c29: 'Der Arzt hilft dem Patienten und erklärt ihm den nächsten Schritt.',
  c31: 'Das Rad des Fahrrads ist neu, und der Mechaniker prüft die Bremse.',
  c34: 'Der Brief des Chefs kommt heute, und die Sekretärin legt ihn auf den Tisch.',
  c36: 'Die Schülerin beantwortet die Frage und erklärt dem Partner ihre Lösung.',
  c37: 'Der Wind weht stark und bewegt die Äste.',
  c38: 'Mama dankt dem Nachbarn und schenkt ihm einen Kuchen.',
  c40: 'Das Dach des Hauses ist rot, und der Maler streicht die Tür.',
  c42: 'Die Freundin schreibt der Oma eine Postkarte.',
  c43: 'Hannah liest dem Kind eine Geschichte vor.',
  c44: 'Ein Hund bellt laut und weckt den Nachbarn.',
  c49: 'Die Decke des Bettes ist warm, und das Kind legt das Kissen darauf.',
  c53: 'Das Auto der Familie steht draußen, und der Vater lädt die Koffer ein.',
  c55: 'Die Biene summt und umfliegt die Blume.',
  c58: 'Der Preis des Buches steht hinten, und die Kundin fragt den Verkäufer.',
  c59: 'Felix folgt seiner Mutter und trägt den Einkaufskorb.',
  c60: 'Ein Vogel baut ein Nest unter dem Dach.',
  c61: 'Die Uhr des Turms ist alt, und der Hausmeister prüft das Uhrwerk.',
  c64: 'Der Himmel wird dunkel, und der Wind bewegt die Wolken.',
  c65: 'Tom dankt dem Helfer und gibt ihm eine Karte.',
  c68: 'Das Licht der Lampe flackert, und die Technikerin prüft das Kabel.',
  c70: 'Der Koch schmeckt die Suppe ab und reicht dem Gast einen Löffel.',
  c73: 'Der Kopf des Löwen ist groß, und der Tierarzt untersucht die Zähne.',
  c77: 'Die Maus versteckt sich unter dem Bett, während die Katze den Raum durchsucht.',
  c80: 'Der Arm des Roboters bewegt sich, während die Technikerin das Programm prüft.',
  c82: 'Die Flöte klingt schön, und der Musiker spielt eine Melodie.',
  c84: 'Die Farbe der Wand ist blau, und der Maler streicht die Tür.',
  c86: 'Ein Fuchs läuft über die Wiese und beobachtet den Hasen.',
  c88: 'Das Herz des Kindes schlägt schnell, und die Ärztin misst den Puls.',
  c91: 'Der Sturm tobt und beschädigt das Dach.',
  c92: 'Mia schreibt ihrer Freundin eine Nachricht.',
  c94: 'Der Geruch des Brotes ist gut, und der Bäcker schneidet eine Scheibe ab.',
  c96: 'Die Rose duftet, und das Kind pflückt eine Blüte.',
  c98: 'Der Fuß des Tisches wackelt, und der Handwerker zieht die Schraube fest.',
  c99: 'Jonas antwortet der Lehrerin und erklärt ihr den Grund.',
  c104: 'Die Stimme des Sängers ist klar, und das Publikum hört jedes Wort.',
  c106: 'Der Ball rollt, und das Kind stoppt ihn.',
  c109: 'Das Gewicht der Kiste ist hoch, und der Arbeiter benutzt einen Wagen.',
}

export function editorialCaseSentenceCount(): number {
  return Object.keys(EDITORIAL_CASE_SENTENCES).length
}

/** Setzt den redaktionellen Satz, wenn die Zielphrase darin unverändert vorkommt. */
export function withEditorialCaseContext(sentence: CaseSentence): CaseSentence {
  const next = EDITORIAL_CASE_SENTENCES[sentence.id]
  if (!next) return sentence
  if (!sentence.targets.every((target) => next.includes(target.surface))) {
    throw new Error(`Zielphrase fehlt im redaktionellen Satz: ${sentence.id}`)
  }
  return { ...sentence, sentence: next }
}
