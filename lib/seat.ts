'use client'

import { useSyncExternalStore } from 'react'

// A player's secret token for a room, kept in this browser so a refresh or a locked
// phone doesn't lose their place.
const key = (code: string) => `who-asked:${code.toUpperCase()}`
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

export function takeSeat(code: string, token: string) {
  localStorage.setItem(key(code), token)
  listeners.forEach((listener) => listener())
}

export function leaveSeat(code: string) {
  localStorage.removeItem(key(code))
  listeners.forEach((listener) => listener())
}

/** The token, null when this browser has no seat, or undefined while the page loads. */
export function useSeat(code: string): string | null | undefined {
  return useSyncExternalStore(subscribe, () => localStorage.getItem(key(code)), () => undefined)
}
