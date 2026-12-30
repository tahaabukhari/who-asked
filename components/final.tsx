'use client'

import Link from 'next/link'
import { rpc } from '@/lib/backend'
import { count, nameList, ranking, type FinalState } from '@/lib/game'
import { useAction } from '@/lib/use-room'
import { LineUp } from './line-up'

export function Final({ room, token, refresh }: { room: FinalState; token: string | null; refresh: () => void }) {
  const { busy, error, run } = useAction(refresh)
  const ranked = ranking(room.players)
  const winners = ranked.filter((p) => p.rank === 1)
  const name = (id: number) => room.players.find((p) => p.id === id)?.name
  const { detective, mystery } = room.awards

  return (
    <main className="final">
      <h1><span dir="auto">{nameList(winners.map((p) => p.name))}</span> {winners.length > 1 ? 'share the win' : 'wins'}</h1>
      <LineUp players={room.players} highlight={winners.length === 1 ? winners[0].id : undefined} label="Final line-up"
        mood={(p) => (winners.some((w) => w.id === p.id) ? 'won' : undefined)} note={(p) => count(p.points, 'point')} />
      <ol className="scores">
        {ranked.map((p) => (
          <li key={p.id} data-me={p.id === room.me?.id || undefined}>
            <span>{p.rank}</span> <span dir="auto">{p.name}</span> <b>{p.points}</b>
          </li>
        ))}
      </ol>
      <dl className="awards">
        {detective && (
          <div>
            <dt>Best detective</dt>
            <dd><b dir="auto">{name(detective.id)}</b> caught {count(detective.count, 'asker')}.</dd>
          </div>
        )}
        {mystery && (
          <div>
            <dt>Hardest to catch</dt>
            <dd><b dir="auto">{name(mystery.id)}</b> was caught by {mystery.caught} of {count(mystery.guesses, 'guess', 'guesses')}.</dd>
          </div>
        )}
      </dl>
      {room.me?.host && (
        <button className="primary" type="button" disabled={busy}
          onClick={() => run(() => rpc('play_again', { p_token: token }))}>
          Play again with new questions
        </button>
      )}
      {room.me && !room.me.host && <p className="status">Stay here if the host wants another game.</p>}
      <p className="error" role="alert">{error}</p>
      <Link href="/">Back to the start</Link>
    </main>
  )
}
