// Simulated players, for trying the game alone and for load tests.
//
//   node scripts/crowd.mjs KXQT 6       6 bots join your room, write questions and play
//   node scripts/crowd.mjs load 10 10   10 rooms of 10 bots play for 40 seconds, then
//                                       the script prints the response times
//
// Set AMPLIFY_BACKEND_URL and AMPLIFY_BACKEND_PUBLISHABLE_KEY to use a deployed backend.
import { setTimeout as sleep } from 'node:timers/promises'

const URL_ = process.env.AMPLIFY_BACKEND_URL ?? 'http://localhost:3001'
const KEY = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? 'hpk_v1.local'
const NAMES = ['Ayesha', 'Bilal', 'Hamza', 'Zainab', 'Usman', 'Mahnoor', 'Saad', 'Fatima', 'Danish', 'Iqra', 'Talha', 'Sana', 'Omar', 'Hira', 'Faizan']
const QUESTIONS = [
  ['What is the best chai order on campus?', ['Doodh patti', 'Green tea', 'Karak', 'Just hot water'], 1],
  ['How many alarms does it take to wake me up?', ['One', 'Three', 'Seven', 'My mother'], 4],
  ['Which city would I move to tomorrow?', ['Lahore', 'Istanbul', 'Hunza', 'Nowhere, I like my bed'], 3],
  ['What is the most overrated food?', ['Pizza', 'Sushi', 'Biryani', 'Instant noodles'], 2],
  ['What excuse do I use most for being late?', ['Traffic', 'Rain', 'The bus', 'I was on time, you were early'], 1],
  ['Which subject came closest to finishing me?', ['Calculus', 'Operating systems', 'Statistics', 'Pakistan studies'], 2],
  ['How much sleep is enough before an exam?', ['None', '2 hours', '6 hours', 'All of it'], 2],
  ['What would I spend my first salary on?', ['Shoes', 'A trip', 'Dinner for my parents', 'Bills'], 3],
]
const random = (list) => list[Math.floor(Math.random() * list.length)]

const times = []
const failures = new Map()
async function rpc(name, args) {
  const started = performance.now()
  const res = await fetch(`${URL_}/rest/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: KEY, 'content-type': 'application/json' },
    body: JSON.stringify(args),
  })
  const text = await res.text()
  times.push(performance.now() - started)
  const body = text ? JSON.parse(text) : null
  if (!res.ok) {
    if (body?.code !== 'P0001') failures.set(res.status, (failures.get(res.status) ?? 0) + 1)
    throw new Error(body?.message ?? `HTTP ${res.status}`)
  }
  return body
}

async function write(token, seed) {
  for (const slot of [1, 2]) {
    const [prompt, options, correct] = QUESTIONS[(seed * 2 + slot) % QUESTIONS.length]
    await rpc('save_question', { p_token: token, p_slot: slot, p_prompt: prompt, p_options: options, p_correct: correct })
  }
}

/** Polls like the web page does, and taps after a moment's thought. */
async function play({ code, token }, until = Infinity, thinkMs = 5000) {
  let tapped = ''
  while (Date.now() < until) {
    const room = await rpc('room_state', { p_code: code, p_token: token }).catch(() => undefined)
    if (room === null || (room && !room.me)) return
    if (room?.phase === 'final' && until === Infinity) return
    const step = `${room?.turn} ${room?.phase}`
    if (room && step !== tapped && (room.phase === 'answer' || room.phase === 'guess')) {
      tapped = step
      const choice = room.phase === 'answer'
        ? { p_answer: 1 + Math.floor(Math.random() * room.options.length) }
        : { p_guess: random(room.players.filter((p) => p.id !== room.me.id)).id }
      sleep(500 + Math.random() * thinkMs)
        .then(() => rpc('submit_pick', { p_token: token, p_turn: room.turn, ...choice })).catch(() => {})
    }
    await sleep(room?.phase === 'lobby' ? 2000 : 1200)
  }
}

const [target, a, b] = process.argv.slice(2)
if (!target) {
  console.log('Usage: node scripts/crowd.mjs <room code> <bots>\n       node scripts/crowd.mjs load <rooms> <players per room>')
  process.exit(1)
}

if (target !== 'load') {
  const names = NAMES.slice(0, Number(a ?? 5))
  await Promise.all(names.map(async (name, i) => {
    const seat = await rpc('join_room', { p_code: target, p_name: name })
    await write(seat.token, i)
    console.log(`${name} joined and wrote two questions`)
    await play(seat)
  }))
} else {
  const [rooms, size] = [Number(a ?? 10), Number(b ?? 10)]
  const seats = []
  const fill = async () => {
    const host = await rpc('create_room', { p_name: 'Host' })
    const others = await Promise.all(Array.from({ length: size - 1 }, (_, i) =>
      rpc('join_room', { p_code: host.code, p_name: `Bot ${i + 1}` })))
    const all = [host, ...others]
    await Promise.all(all.map((seat, i) => write(seat.token, i)))
    await rpc('start_game', { p_token: host.token })
    seats.push(...all)
  }
  // Five rooms at a time, because only the play is being measured.
  for (let i = 0; i < rooms; i += 5) await Promise.all(Array.from({ length: Math.min(5, rooms - i) }, fill))

  times.length = 0
  failures.clear()
  const seconds = 40
  const until = Date.now() + seconds * 1000
  await Promise.all(seats.map(async (seat) => {
    await sleep(Math.random() * 1200) // real players don't poll in step
    await play(seat, until)
  }))
  times.sort((x, y) => x - y)
  const at = (q) => Math.round(times[Math.floor(q * (times.length - 1))])
  console.log(`${rooms} rooms x ${size} players: ${(times.length / seconds).toFixed(0)} requests/s, `
    + `p50 ${at(0.5)} ms, p95 ${at(0.95)} ms, p99 ${at(0.99)} ms, `
    + `failed ${[...failures].map(([s, n]) => `${n} x HTTP ${s}`).join(', ') || 'none'}`)
}
