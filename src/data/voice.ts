import { rewrittenVoicePairs } from './voice-pairs'
import { voiceErrorsExtra } from './voice.extra'

export type VoiceTense = 'praesens' | 'praeteritum' | 'perfekt' | 'plusquam' | 'futur1' | 'futur2'

export const voiceTenseLabels: Record<VoiceTense, string> = {
  praesens: 'Passiv Präsens',
  praeteritum: 'Passiv Präteritum',
  perfekt: 'Passiv Perfekt',
  plusquam: 'Passiv Plusquamperfekt',
  futur1: 'Passiv Futur I',
  futur2: 'Passiv Futur II',
}

export interface VoicePair {
  id: string
  difficulty: 1 | 2 | 3
  tense: VoiceTense
  active: string
  passive: string
  agent: string
  patient: string
  activeObject: string
  passiveAgent: string
  parts: string[]
}

export const voicePairs: readonly VoicePair[] = rewrittenVoicePairs

export const voicePatternSentence = {
  sentence: 'Der Ball wird bis zum Abpfiff geschossen worden sein.',
  tense: 'futur2' as const,
  parts: ['wird', 'geschossen', 'worden', 'sein'],
}

export const voiceErrors = [
  {
    id: 've1',
    faulty: 'Der Ball wird vom Jungen auf das Tor schießen.',
    correct: 'Der Ball wird vom Jungen auf das Tor geschossen.',
    error: 'schießen',
    note: 'Im Passiv Präsens steht wird mit dem Partizip II: geschossen.',
  },
  {
    id: 've2',
    faulty: 'Der Ball ist nach dem Spiel geschossen geworden.',
    correct: 'Der Ball ist nach dem Spiel geschossen worden.',
    error: 'geworden',
    note: 'Im Passiv Perfekt steht worden, nicht geworden.',
  },
  {
    id: 've3',
    faulty: 'Die Aufgabe werden an der Tafel erklärt.',
    correct: 'Die Aufgabe wird an der Tafel erklärt.',
    error: 'werden',
    note: 'Die Aufgabe ist Singular. Deshalb steht wird, nicht werden.',
  },
  {
    id: 've4',
    faulty: 'Das Haus wird von den Kindern im Werkraum bauen.',
    correct: 'Das Haus wird von den Kindern im Werkraum gebaut.',
    error: 'bauen',
    note: 'Nach wird steht das Partizip II: gebaut.',
  },
  {
    id: 've5',
    faulty: 'Die Tür wurde vor dem Sturm geschlossen worden.',
    correct: 'Die Tür ist vor dem Sturm geschlossen worden.',
    error: 'wurde',
    note: 'Passiv Perfekt bildet man mit ist oder sind, dem Partizip II und worden.',
  },
  ...voiceErrorsExtra,
] as const
