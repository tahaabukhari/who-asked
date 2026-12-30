'use client'

import { useEffect, useState } from 'react'
import { rpc } from '@/lib/backend'
import { count, ranking, type PlayState, type RevealState } from '@/lib/game'
import { useAction } from '@/lib/use-room'
import { LineUp } from './line-up'

function Timer({ endsAt }: { endsAt: number }) {
  const [now, setNow] = useState(endsAt)
  useEffect(() => {
    const tick = () => setNow(performance.now())
    const timer = setInterval(tick, 200)
    tick()
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.ceil((endsAt - now) / 1000))
  return <p className="timer" data-low={seconds <= 5 || undefined} role="timer">{seconds}<span className="sr-only"> seconds left</span></p>
}

export function Play({ room, token, endsAt, refresh }: {
  room: PlayState | RevealState
  token: string | null
  endsAt: number
  refresh: () => void
}) {
  return (
    <main className="play" data-phase={room.phase}>
      <header>
        <p>Question {room.turn} of {room.turns}</p>
        <Timer key={`${room.turn}-${room.phase}`} endsAt={endsAt} />
      </header>
      <h1 className="prompt" dir="auto">{room.prompt}</h1>
      {/* a new key for each step, so one step's tap never shows in the next */}
      {room.phase === 'reveal'
        ? <Reveal key={`${room.turn}-reveal`} room={room} token={token} refresh={refresh} />
        : <Ask key={`${room.turn}-${room.phase}`} room={room as PlayState} token={token} refresh={refresh} />}
    </main>
  )
}

function Ask({ room, token, refresh }: { room: PlayState; token: string | null; refresh: () => void }) {
  const { busy, error, run } = useAction(refresh)
  const [tapped, setTapped] = useState<number | null>(null)
  const guessing = room.phase === 'guess'
  const picked = (guessing ? room.myGuess : room.myAnswer) ?? (busy ? tapped : null)
  const waiting = room.players.length - room.done

  function pick(value: number) {
    setTapped(value)
    run(() => rpc('submit_pick', { p_token: token, p_turn: room.turn, [guessing ? 'p_guess' : 'p_answer']: value }))
  }

  return (
    <>
      {room.mine && (
        <p className="secret">
          {guessing
            ? 'This one is yours. Point at someone so nobody suspects you.'
            : 'You asked this one. Tap any answer so nobody suspects you.'}
        </p>
      )}
      {guessing ? (
        <section>
          <h2>Who asked?</h2>
          <LineUp players={room.players} show={(p) => p.id !== room.me?.id} picked={picked} label="Suspects"
            onPick={room.me ? (p) => pick(p.id) : undefined} />
        </section>
      ) : (
        <ol className="options">
          {room.options.map((option, i) => (
            <li key={i}>
              <button type="button" disabled={!room.me || picked != null} data-picked={picked === i + 1 || undefined}
                aria-pressed={picked === i + 1} onClick={() => pick(i + 1)}>
                <b>{'ABCD'[i]}</b> <span dir="auto">{option}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
      <p className="status" aria-live="polite">
        {!room.me ? `${room.done} of ${count(room.players.length, 'player')} locked in`
          : picked != null ? `Locked in. Waiting for ${count(waiting, 'more player')}.`
          : guessing ? 'Tap the one you suspect.' : 'Tap your answer. The first tap counts.'}
      </p>
      <p className="error" role="alert">{error}</p>
    </>
  )
}

function Reveal({ room, token, refresh }: { room: RevealState; token: string | null; refresh: () => void }) {
  const { busy, error, run } = useAction(refresh)
  const author = room.players.find((p) => p.id === room.authorId)
  const right = room.myAnswer === room.correct
  const caught = room.myGuess === room.authorId
  const votes = (id: number) => room.guessCounts[id] ?? 0
  const gained = Number(right) + Number(caught)

  return (
    <>
      <p className="right-answer"><b>✓</b> <span dir="auto">{room.options[room.correct - 1]}</span></p>
      <section>
        <h2 aria-live="polite"><span dir="auto">{author?.name}</span> asked!</h2>
        {room.me && (
          <p className="result">
            {room.mine
              ? (votes(room.authorId) ? `${count(votes(room.authorId), 'player')} saw through you.` : 'Nobody suspected you.')
              : `+${gained}. ${right ? 'Right answer' : 'Wrong answer'}, ${caught ? 'and you caught them.' : 'and they got past you.'}`}
          </p>
        )}
        <LineUp players={room.players} highlight={room.authorId} picked={room.mine ? null : room.myGuess} label="Who got the blame"
          show={(p) => p.id === room.authorId || votes(p.id) > 0}
          mood={(p) => (p.id !== room.authorId ? undefined : votes(p.id) ? 'caught' : 'won')}
          note={(p) => (votes(p.id) ? `Blamed by ${votes(p.id)}` : 'Blamed by 0')} />
      </section>
      <section>
        <h2>How everyone answered</h2>
        <ol className="options" data-revealed>
          {room.options.map((option, i) => (
            <li key={i} data-correct={room.correct === i + 1 || undefined} data-picked={room.myAnswer === i + 1 || undefined}>
              <b>{room.correct === i + 1 ? '✓' : 'ABCD'[i]}</b> <span dir="auto">{option}</span>
              <small>{count(room.answerCounts[i], 'pick')}</small>
            </li>
          ))}
        </ol>
      </section>
      <section>
        <h2>Scores</h2>
        <ol className="scores">
          {ranking(room.players).map((p) => (
            <li key={p.id} data-me={p.id === room.me?.id || undefined}>
              <span>{p.rank}</span> <span dir="auto">{p.name}</span> <b>{p.points}</b>
            </li>
          ))}
        </ol>
      </section>
      {room.me?.host && (
        <button className="primary sticky" type="button" disabled={busy}
          onClick={() => run(() => rpc('next_question', { p_token: token, p_turn: room.turn }))}>
          {room.turn < room.turns ? 'Next question' : 'Show the winner'}
        </button>
      )}
      <p className="error" role="alert">{error}</p>
    </>
  )
}
