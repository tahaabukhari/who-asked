'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { rpc } from './backend'
import type { RoomState } from './game'

const LOBBY_MS = 2000
const PLAY_MS = 1200
// Polling keeps the database awake and uses the plan's hours, so a forgotten tab stops.
const IDLE_MS = 15 * 60_000

type Snapshot = { room: RoomState | null; receivedAt: number }

/** Keeps a room up to date by polling, because the Amplify data API has no live updates. */
export function useRoom(code: string, token: string | null | undefined) {
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [error, setError] = useState('')
  const [paused, setPaused] = useState(false)
  const refreshNow = useRef(() => {})

  useEffect(() => {
    if (token === undefined || paused) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let latest = 0
    let seen = ''
    let changedAt = Date.now()

    async function poll() {
      clearTimeout(timer)
      const request = ++latest
      let wait = LOBBY_MS
      try {
        const room = await rpc<RoomState | null>('room_state', { p_code: code, p_token: token },
          { attempts: 1, timeout: 5000 })
        if (stopped || request !== latest) return // a newer poll is on its way
        setSnapshot({ room, receivedAt: performance.now() })
        setError('')
        if (!room || room.phase === 'final') wait = LOBBY_MS * 2
        else if (room.phase !== 'lobby') wait = Math.min(PLAY_MS, (room.msLeft ?? PLAY_MS) + 50)

        const now = JSON.stringify({ ...room, msLeft: 0 })
        if (now !== seen) [seen, changedAt] = [now, Date.now()]
        else if (Date.now() - changedAt > IDLE_MS) return setPaused(true)
      } catch {
        if (stopped || request !== latest) return
        setError('Connection trouble. Trying again…')
      }
      if (!document.hidden) timer = setTimeout(poll, wait)
    }

    const onVisible = () => { if (!document.hidden) poll() }
    refreshNow.current = poll
    document.addEventListener('visibilitychange', onVisible)
    poll()
    return () => {
      stopped = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [code, token, paused])

  const refresh = useCallback(() => refreshNow.current(), [])
  const resume = useCallback(() => setPaused(false), [])
  return { snapshot, error, paused, refresh, resume }
}

/** Runs one action at a time, and keeps its error message for the screen. */
export function useAction(after?: () => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run(action: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await action()
      after?.()
    } catch (e) {
      setError((e as Error).message)
      after?.()
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}
