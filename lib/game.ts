export type Player = { id: number; name: string; host: boolean; points: number; written: number }

export type Question = { slot: number; prompt: string; options: string[]; correct: number }

type Common = {
  code: string
  turn: number
  turns: number
  msLeft: number | null
  me: { id: number; name: string; host: boolean } | null
  players: Player[]
}

type Asked = Common & {
  prompt: string
  options: string[]
  mine: boolean
  myAnswer: number | null
  myGuess: number | null
  done: number
}

export type LobbyState = Common & { phase: 'lobby'; myQuestions: Question[] }
export type PlayState = Asked & { phase: 'answer' | 'guess' }
export type RevealState = Asked & {
  phase: 'reveal'
  correct: number
  authorId: number
  answerCounts: number[]
  guessCounts: Record<string, number>
}
export type FinalState = Common & {
  phase: 'final'
  awards: {
    detective: { id: number; count: number } | null
    mystery: { id: number; caught: number; guesses: number } | null
  }
}

/** What the room_state function in migrations/ returns. */
export type RoomState = LobbyState | PlayState | RevealState | FinalState

/** Players from most to fewest points. Equal points share a rank. */
export function ranking(players: Player[]) {
  return [...players]
    .sort((a, b) => b.points - a.points || a.id - b.id)
    .map((player) => ({ ...player, rank: 1 + players.filter((p) => p.points > player.points).length }))
}

/** "1 player", "3 players" */
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** "Ali", "Ali and Sana", "Ali, Sana and Omar" */
export const nameList = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`

export const IDEAS = [
  'What is the best chai order on campus?',
  'How many hours of sleep is enough before an exam?',
  'What was my first phone?',
  'Which city would I move to tomorrow?',
  'What did I have for breakfast today?',
  'Which subject came closest to finishing me?',
  'What is the most overrated food?',
  'How many alarms does it take to wake me up?',
  'What excuse have I used the most for being late?',
  'Which film can I quote from start to end?',
  'What was I scared of as a kid?',
  'What would I spend my first salary on?',
]
