// Runs in real time (about a minute): nobody taps, so every phase must end by itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { lobby, pick, rpc, state } from './helpers.mjs'

test('phases end on their own, and late taps are refused', async () => {
  const players = await lobby()
  await rpc('start_game', { p_token: players[0].token })
  for (const [phase, seconds] of [['answer', 25], ['guess', 20], ['reveal', 12]]) {
    const s = await state(players[1])
    assert.equal(s.phase, phase)
    assert.ok(s.msLeft > (seconds - 2) * 1000 && s.msLeft <= seconds * 1000, `${phase}: ${s.msLeft}`)
    await sleep(s.msLeft + 100)
    if (phase === 'answer') await assert.rejects(pick(players[1], 1, { p_answer: 1 }), /time is up/)
    // many phones poll at the same moment: the room must move by one phase only
    if (phase !== 'reveal') await Promise.all(Array.from({ length: 20 }, () => state(players[2])))
  }
  const s = await state(players[1])
  assert.equal(s.phase, 'answer')
  assert.equal(s.turn, 2)
  assert.ok(s.players.every((p) => p.points === 0))
})
