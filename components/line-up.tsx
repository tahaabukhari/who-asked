import type { ReactNode } from 'react'
import type { Player } from '@/lib/game'
import { Suspect } from './suspect'

/** Players standing against the wall. With onPick, each one is a button. */
export function LineUp({ players, note, highlight, picked, show = () => true, onPick, label }: {
  players: Player[]
  note?: (player: Player) => ReactNode
  highlight?: number // steps forward while everyone else fades back
  picked?: number | null
  show?: (player: Player) => boolean // filter here, not in players: a player's place sets their look
  onPick?: (player: Player) => void
  label: string
}) {
  return (
    <ul className="line-up" aria-label={label} data-revealed={highlight !== undefined || undefined}>
      {players.map((player, index) => {
        if (!show(player)) return null
        const inside = (
          <>
            <Suspect index={index} />
            <span className="tag" dir="auto">{player.name}</span>
            {note && <span className="note">{note(player)}</span>}
          </>
        )
        return (
          <li key={player.id} data-highlight={player.id === highlight || undefined} data-picked={player.id === picked || undefined}>
            {onPick ? (
              <button type="button" onClick={() => onPick(player)} disabled={picked != null} aria-pressed={player.id === picked}>
                {inside}
              </button>
            ) : inside}
          </li>
        )
      })}
    </ul>
  )
}
