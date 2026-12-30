'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { rpc } from '@/lib/backend'
import { takeSeat } from '@/lib/seat'
import { useAction } from '@/lib/use-room'
import { Suspect } from './suspect'

type Seat = { code: string; token: string }

export function Home() {
  const router = useRouter()
  const { busy, error, run } = useAction()
  const [name, setName] = useState('')
  const [code, setCode] = useState('')

  const enter = (call: () => Promise<Seat>) => run(async () => {
    const seat = await call()
    takeSeat(seat.code, seat.token)
    router.push(`/room/${seat.code}`)
  })

  return (
    <main className="home">
      <h1>Who Asked?</h1>
      <p className="lede">
        Everyone writes two questions. Answer them all, then work out which of your friends asked.
      </p>

      <div className="scene">
        <div className="crowd">
          {[9, 1, 6, 0, 3, 7, 5].map((i) => <Suspect key={i} index={i} />)}
        </div>
        <form className="board" onSubmit={(e) => {
          e.preventDefault()
          enter(() => rpc<Seat>('join_room', { p_code: code, p_name: name }))
        }}>
          <label>
            Your name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={16} required
              autoComplete="nickname" dir="auto" />
          </label>
          <label>
            Room code
            <input className="code-input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().trim())}
              maxLength={4} required autoComplete="off" autoCapitalize="characters" spellCheck={false} />
          </label>
          <button className="primary" disabled={busy}>Join room</button>
          <button className="quiet" type="button" disabled={busy} onClick={(e) => {
            const field = e.currentTarget.form!.elements[0] as HTMLInputElement
            if (field.reportValidity()) enter(() => rpc<Seat>('create_room', { p_name: name }))
          }}>
            Make a new room
          </button>
          <p className="error" role="alert">{error}</p>
        </form>
      </div>

      <section className="rules">
        <h2>How it works</h2>
        <ul>
          <li>Make a room and share its code. You need 3 to 30 players.</li>
          <li>For each question, pick an answer. The right one is worth 1 point.</li>
          <li>Then point at whoever you think asked it. Catching them is worth 1 more.</li>
          <li>When your own question comes up, tap along so nobody suspects you.</li>
        </ul>
      </section>
    </main>
  )
}
