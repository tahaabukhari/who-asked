import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { http, lobby, pick, question, rpc, state } from './helpers.mjs'

describe('a full game', () => {
  test('scores answers and guesses, and hides them until the reveal', async () => {
    const players = await lobby()
    const [host] = players
    await rpc('start_game', { p_token: host.token })
    const expected = new Map(players.map((p) => [p.id, 0]))

    for (let turn = 1; turn <= 6; turn++) {
      const views = await Promise.all(players.map(state))
      assert.equal(views[0].phase, 'answer')
      assert.equal(views[0].turn, turn)
      for (const v of views) {
        for (const secret of ['correct', 'authorId', 'answerCounts', 'guessCounts']) assert.ok(!(secret in v), secret)
      }
      const author = players[views.findIndex((v) => v.mine)]
      assert.equal(views.filter((v) => v.mine).length, 1)
      assert.equal(author.name, views[0].prompt.split(' ')[0])
      const [first, second] = players.filter((p) => p !== author)
      const { options } = views[0]
      assert.deepEqual([...options].sort(), ['Also wrong', 'Right', 'Wrong'])
      const [right, wrong] = [options.indexOf('Right') + 1, options.indexOf('Wrong') + 1]
      const counts = options.map((_, i) => Number(i + 1 === right || i + 1 === wrong))

      // first: right answer, right guess. second: wrong answer, wrong guess. author: a perfect bluff.
      await Promise.all([
        pick(first, turn, { p_answer: right }), pick(second, turn, { p_answer: wrong }), pick(author, turn, { p_answer: right }),
      ])
      assert.equal((await state(host)).phase, 'guess', 'moves on once everyone has answered')
      await Promise.all([
        pick(first, turn, { p_guess: author.id }), pick(second, turn, { p_guess: first.id }), pick(author, turn, { p_guess: first.id }),
      ])
      expected.set(first.id, expected.get(first.id) + 2)

      const reveal = await state(host)
      assert.equal(reveal.phase, 'reveal')
      assert.equal(reveal.authorId, author.id)
      assert.equal(reveal.correct, right)
      assert.deepEqual(reveal.answerCounts, counts, "the author's bluff is not counted")
      assert.deepEqual(reveal.guessCounts, { [author.id]: 1, [first.id]: 1 })
      for (const p of reveal.players) assert.equal(p.points, expected.get(p.id))
      await rpc('next_question', { p_token: host.token, p_turn: turn })
    }

    const final = await state(host)
    assert.equal(final.phase, 'final')
    assert.equal(final.players.reduce((sum, p) => sum + p.points, 0), 12)
    assert.ok(final.awards.detective.count >= 1)
    assert.equal(final.awards.mystery.guesses, 4)

    await rpc('play_again', { p_token: host.token })
    const again = await state(host)
    assert.equal(again.phase, 'lobby')
    assert.ok(again.players.every((p) => p.points === 0 && p.written === 0))
  })

  test('a short game takes one question from each player first', async () => {
    const players = await lobby(['A', 'B', 'C', 'D'])
    await rpc('start_game', { p_token: players[0].token, p_turns: 4 })
    const authors = new Set()
    for (let turn = 1; turn <= 4; turn++) {
      const s = await state(players[0])
      assert.equal(s.turns, 4)
      authors.add(s.prompt.split(' ')[0])
      await Promise.all(players.map((p) => pick(p, turn, { p_answer: 1 })))
      await Promise.all(players.map((p, i) => pick(p, turn, { p_guess: players[(i + 1) % 4].id })))
      await rpc('next_question', { p_token: players[0].token, p_turn: turn })
    }
    assert.equal(authors.size, 4)
  })
})

describe('fair play', () => {
  test('shuffles the options, because people type the right one first', async () => {
    const places = await Promise.all(Array.from({ length: 24 }, async () => {
      const [host] = await lobby()
      await rpc('start_game', { p_token: host.token })
      return (await state(host)).options.indexOf('Right')
    }))
    // the chance that 24 fair shuffles miss one of the 3 places is about 1 in 5,600
    assert.equal(new Set(places).size, 3)
  })

  test('only the first tap counts', async () => {
    const [host, a, b] = await lobby()
    await rpc('start_game', { p_token: host.token })
    await pick(a, 1, { p_answer: 2 })
    await pick(a, 1, { p_answer: 1 })
    const s = await state(a)
    assert.equal(s.myAnswer, 2)
    assert.equal(s.done, 1)
    assert.equal((await state(b)).myAnswer, null)
  })

  test('refuses picks for the wrong phase, turn, option or player', async () => {
    const [host, a] = await lobby()
    await rpc('start_game', { p_token: host.token })
    await assert.rejects(pick(a, 1, { p_guess: host.id }), /time is up/)
    await assert.rejects(pick(a, 2, { p_answer: 1 }), /time is up/)
    await assert.rejects(pick(a, 1, { p_answer: 4 }), /Pick one/)
    await assert.rejects(pick(a, 1, {}), /Pick one/)
    await assert.rejects(pick({ token: crypto.randomUUID() }, 1, { p_answer: 1 }), /not in this room/)
  })

  test('nobody can guess themselves', async () => {
    const players = await lobby()
    await rpc('start_game', { p_token: players[0].token })
    await Promise.all(players.map((p) => pick(p, 1, { p_answer: 1 })))
    await assert.rejects(pick(players[1], 1, { p_guess: players[1].id }), /another player/)
    await assert.rejects(pick(players[1], 1, { p_guess: 0 }), /another player/)
  })

  test('simultaneous last taps move the room on exactly once', async () => {
    const players = await lobby(Array.from({ length: 12 }, (_, i) => `P${i}`))
    await rpc('start_game', { p_token: players[0].token })
    await Promise.all(players.map((p) => pick(p, 1, { p_answer: 1 })))
    const s = await state(players[0])
    assert.equal(s.phase, 'guess')
    assert.equal(s.done, 0)
  })

  test('only the host runs the room', async () => {
    const [host, a, b] = await lobby()
    await assert.rejects(rpc('start_game', { p_token: a.token }), /Only the host/)
    await assert.rejects(rpc('remove_player', { p_token: a.token, p_player_id: b.id }), /Only the host/)
    await rpc('start_game', { p_token: host.token })
    await assert.rejects(rpc('next_question', { p_token: a.token, p_turn: 1 }), /Only the host/)
    await assert.rejects(rpc('play_again', { p_token: a.token }), /Only the host/)
    await assert.rejects(rpc('remove_player', { p_token: host.token, p_player_id: b.id }), /Nobody can leave/)
  })
})

describe('the lobby', () => {
  test('codes ignore case, and names are cleaned and unique', async () => {
    const host = await rpc('create_room', { p_name: '  Zara   Khan ' })
    assert.match(host.code, /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/)
    assert.equal((await state(host)).me.name, 'Zara Khan')
    await rpc('join_room', { p_code: ` ${host.code.toLowerCase()} `, p_name: 'علی' })
    await assert.rejects(rpc('join_room', { p_code: host.code, p_name: 'zara khan' }), /already has that name/)
    await assert.rejects(rpc('join_room', { p_code: host.code, p_name: '   ' }), /1 to 16/)
    await assert.rejects(rpc('join_room', { p_code: host.code, p_name: 'x'.repeat(17) }), /1 to 16/)
    await assert.rejects(rpc('join_room', { p_code: 'AAAA', p_name: 'Ali' }), /No room/)
  })

  test('checks questions, and lets players edit them until the start', async () => {
    const host = await rpc('create_room', { p_name: 'Host' })
    const save = (p) => rpc('save_question', {
      p_token: host.token, p_slot: 1, p_prompt: 'What is it?', p_options: ['a', 'b'], p_correct: 1, ...p })
    await assert.rejects(save({ p_slot: 3 }), /two questions/)
    await assert.rejects(save({ p_prompt: 'a' }), /3 to 140/)
    await assert.rejects(save({ p_options: ['a'] }), /2 to 4/)
    await assert.rejects(save({ p_options: ['a', ' A '] }), /the same/)
    await assert.rejects(save({ p_options: ['a', ''] }), /1 to 60/)
    await assert.rejects(save({ p_correct: 3 }), /which option/)
    await save({})
    await save({ p_prompt: 'Edited?' })
    const { myQuestions } = await state(host)
    assert.deepEqual(myQuestions, [{ slot: 1, prompt: 'Edited?', options: ['a', 'b'], correct: 1 }])
  })

  test('needs 3 players, and is closed once the game starts', async () => {
    const host = await rpc('create_room', { p_name: 'Host' })
    await assert.rejects(rpc('start_game', { p_token: host.token }), /at least 3 players/)
    const [h] = await lobby()
    await rpc('start_game', { p_token: h.token })
    await assert.rejects(rpc('join_room', { p_code: h.code, p_name: 'Late' }), /already started/)
    await assert.rejects(question(h.token, 1), /locked/)
  })

  test('a leaving host hands over, and the last one out closes the room', async () => {
    const [host, ...others] = await lobby()
    const [a, b] = others.sort((x, y) => x.id - y.id) // they join together, so the order varies
    await rpc('remove_player', { p_token: host.token, p_player_id: host.id })
    const s = await state(a)
    assert.equal(s.me.host, true)
    assert.equal(s.players.length, 2)
    await rpc('remove_player', { p_token: a.token, p_player_id: b.id })
    await assert.rejects(question(b.token, 1), /not in this room/)
    await rpc('remove_player', { p_token: a.token, p_player_id: a.id })
    assert.equal(await state(a), null)
  })

  test('holds 30 players at most, even when they join at once', async () => {
    const host = await rpc('create_room', { p_name: 'Host' })
    const joins = await Promise.allSettled(
      Array.from({ length: 35 }, (_, i) => rpc('join_room', { p_code: host.code, p_name: `P${i}` })))
    assert.equal(joins.filter((j) => j.status === 'fulfilled').length, 29)
  })
})

describe('what outsiders can reach', () => {
  test('no table is served, and the big screen gets no private data', async () => {
    for (const table of ['rooms', 'players', 'questions', 'picks']) {
      assert.ok((await http(`/rest/${table}`, undefined, 'GET')).status >= 400, table)
    }
    const players = await lobby()
    const screen = await rpc('room_state', { p_code: players[0].code })
    assert.equal(screen.me, null)
    assert.deepEqual(screen.myQuestions, [])
    assert.ok(!JSON.stringify(screen).includes(players[0].token))
  })

  test('internal functions are not callable', async () => {
    for (const fn of ['advance', 'tick', 'player_for', 'clean']) {
      assert.ok((await http(`/rest/rpc/${fn}`, {})).status >= 400, fn)
    }
  })

  test('nobody can register an account', async () => {
    const { status } = await http('/auth/sign-up/email', { email: 'a@example.com', password: 'correct horse', name: 'A' })
    assert.ok(status >= 400)
  })
})
