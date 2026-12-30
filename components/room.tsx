'use client'

import Link from 'next/link'
import { useState } from 'react'
import { rpc } from '@/lib/backend'
import { takeSeat, useSeat } from '@/lib/seat'
import { useAction, useRoom } from '@/lib/use-room'
import { Final } from './final'
import { Lobby } from './lobby'
import { Play } from './play'

export function Room({ code, bigScreen }: { code: string; bigScreen: boolean }) {
  const seat = useSeat(code)
  const token = bigScreen && seat !== undefined ? null : seat
  const { snapshot, error, paused, refresh, resume } = useRoom(code, token)

  if (paused) {
    return (
      <main className="message">
        <h1>Still there?</h1>
        <p>Nothing has happened here for a while, so this page stopped updating.</p>
        <button className="primary" type="button" onClick={resume}>Keep playing</button>
      </main>
    )
  }
  if (!snapshot) {
    return <main className="message"><p role="status">{error || 'Finding the room…'}</p></main>
  }

  const { room, receivedAt } = snapshot
  if (!room) {
    return (
      <main className="message">
        <h1>No room {code}</h1>
        <p>The code is wrong, or the room has closed.</p>
        <Link className="primary" href="/">Join another room</Link>
      </main>
    )
  }
  if (!room.me && !bigScreen) return <JoinHere code={room.code} open={room.phase === 'lobby'} />

  const shared = { token: token ?? null, refresh }
  return (
    <div className={bigScreen ? 'big-screen' : undefined}>
      {error && <p className="offline" role="alert">{error}</p>}
      {room.phase === 'lobby' && <Lobby room={room} {...shared} />}
      {(room.phase === 'answer' || room.phase === 'guess' || room.phase === 'reveal') && (
        <Play room={room} endsAt={receivedAt + (room.msLeft ?? 0)} {...shared} />
      )}
      {room.phase === 'final' && <Final room={room} {...shared} />}
    </div>
  )
}

function JoinHere({ code, open }: { code: string; open: boolean }) {
  const { busy, error, run } = useAction()
  const [name, setName] = useState('')
  return (
    <main className="message">
      <h1>Room {code}</h1>
      {open ? (
        <form className="board" onSubmit={(e) => {
          e.preventDefault()
          run(async () => {
            const seat = await rpc<{ code: string; token: string }>('join_room', { p_code: code, p_name: name })
            takeSeat(seat.code, seat.token)
          })
        }}>
          <label>
            Your name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={16} required autoComplete="nickname" dir="auto" />
          </label>
          <button className="primary" disabled={busy}>Join room</button>
          <p className="error" role="alert">{error}</p>
        </form>
      ) : <p>This game has already started, so you can only watch.</p>}
      <Link href={`/room/${code}?screen=1`}>Show this room on a big screen</Link>
    </main>
  )
}
