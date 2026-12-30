import assert from 'node:assert/strict'
import { test } from 'node:test'
import { count, nameList, ranking } from '../../lib/game.ts'

const player = (id, points) => ({ id, name: `P${id}`, host: id === 1, points, written: 2 })

test('ranks by points, and equal points share a rank', () => {
  const ranked = ranking([player(1, 3), player(2, 7), player(3, 7), player(4, 5)])
  assert.deepEqual(ranked.map((p) => [p.id, p.rank]), [[2, 1], [3, 1], [4, 3], [1, 4]])
})

test('ranking leaves the original order alone, because it decides how suspects look', () => {
  const players = [player(1, 0), player(2, 4)]
  ranking(players)
  assert.deepEqual(players.map((p) => p.id), [1, 2])
})

test('counts one and many', () => {
  assert.equal(count(1, 'player'), '1 player')
  assert.equal(count(0, 'pick'), '0 picks')
})

test('joins names the way people say them', () => {
  assert.equal(nameList([]), '')
  assert.equal(nameList(['Ali']), 'Ali')
  assert.equal(nameList(['Ali', 'Sana']), 'Ali and Sana')
  assert.equal(nameList(['Ali', 'Sana', 'Omar']), 'Ali, Sana and Omar')
})
