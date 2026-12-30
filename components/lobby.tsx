'use client'

import { useState } from 'react'
import { encode } from 'uqr'
import { rpc } from '@/lib/backend'
import { count, nameList, type LobbyState } from '@/lib/game'
import { leaveSeat } from '@/lib/seat'
import { useAction } from '@/lib/use-room'
import { LineUp } from './line-up'
import { QuestionEditor } from './question-editor'

function QrCode({ text }: { text: string }) {
  const { data, size } = encode(text)
  const path = data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ''))).join('')
  return (
    <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR code that opens this room">
      <path d={path} />
    </svg>
  )
}

export function Lobby({ room, token, refresh }: { room: LobbyState; token: string | null; refresh: () => void }) {
  const { busy, error, run } = useAction(refresh)
  const [limit, setLimit] = useState(0)
  const [copyLabel, setCopyLabel] = useState('Copy invite link')
  const { me, players } = room
  const link = `${location.origin}/room/${room.code}`
  const total = players.reduce((sum, p) => sum + p.written, 0)
  const writing = players.filter((p) => p.written < 2)
  const turns = limit && limit < total ? limit : total

  const status = players.length < 3
    ? `You need ${count(3 - players.length, 'more player')}.`
    : total < 3 ? 'You need at least 3 questions.'
    : writing.length === 0 ? 'Everyone is ready.'
    : `Still writing: ${nameList(writing.map((p) => (p.id === me?.id ? 'you' : p.name)))}.`

  return (
    <main className="lobby">
      <section className="invite">
        <div className="board">
          <p>Room code</p>
          <h1 className="code">{room.code}</h1>
          {me && (
            <button className="quiet" type="button" onClick={() => {
              navigator.clipboard.writeText(link)
                .then(() => setCopyLabel('Link copied'), () => setCopyLabel('Could not copy. Share the code.'))
            }}>
              {copyLabel}
            </button>
          )}
        </div>
        <figure>
          <QrCode text={link} />
          <figcaption>Scan to join</figcaption>
        </figure>
      </section>

      <section>
        <h2>{count(players.length, 'suspect')} so far</h2>
        <LineUp players={players} label="Players in this room" note={(p) => (
          <>
            {p.written === 2 ? 'Ready' : `${p.written} of 2 written`}
            {me?.host && p.id === me.id && <span>Host</span>}
            {me?.host && p.id !== me.id && (
              <button className="link" type="button" disabled={busy}
                onClick={() => run(() => rpc('remove_player', { p_token: token, p_player_id: p.id }))}>
                Remove<span className="sr-only"> {p.name}</span>
              </button>
            )}
          </>
        )} />
      </section>

      {me && token && (
        <section>
          <h2>Your two questions</h2>
          <p className="muted">Nobody sees who wrote them. Write one that sounds like somebody else.</p>
          <div className="editors">
            {[1, 2].map((slot) => (
              <QuestionEditor key={slot} slot={slot} token={token}
                saved={room.myQuestions.find((q) => q.slot === slot)} onSaved={refresh} />
            ))}
          </div>
        </section>
      )}

      <section className="start" aria-live="polite">
        <p><strong>{status}</strong>{me && !me.host && ` ${players.find((p) => p.host)?.name} starts the game.`}</p>
        {me?.host && (
          <>
            {total > 10 && (
              <label>
                Questions to play
                <select value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
                  <option value={0}>All {total}</option>
                  {[10, 20].filter((n) => n < total).map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
            )}
            <button className="primary" type="button" disabled={busy || players.length < 3 || total < 3}
              onClick={() => run(() => rpc('start_game', { p_token: token, p_turns: limit || null }))}>
              {writing.length && total >= 3 ? 'Start anyway' : 'Start the game'}
            </button>
            {total >= 3 && <p className="muted">{count(turns, 'question')}, about {Math.max(1, Math.round(turns * 0.7))} min.</p>}
          </>
        )}
        {me?.host && <a href={`/room/${room.code}?screen=1`} target="_blank">Show this room on a big screen</a>}
        {me && (
          <button className="link" type="button" disabled={busy} onClick={() => run(async () => {
            await rpc('remove_player', { p_token: token, p_player_id: me.id })
            leaveSeat(room.code)
          })}>
            Leave this room
          </button>
        )}
        <p className="error" role="alert">{error}</p>
      </section>
    </main>
  )
}
