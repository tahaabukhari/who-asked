// Talks to a running backend the way a browser does: publishable key only, no login.
const URL_ = process.env.AMPLIFY_BACKEND_URL ?? 'http://localhost:3001'
const KEY = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? 'hpk_v1.local'

export async function http(path, body, method = 'POST') {
  const res = await fetch(`${URL_}${path}`, {
    method,
    headers: { apikey: KEY, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}

export async function rpc(name, args = {}) {
  const { status, body } = await http(`/rest/rpc/${name}`, args)
  if (status >= 400) throw new Error(body?.message ?? `HTTP ${status}`)
  return body
}

export const state = (player) => rpc('room_state', { p_code: player.code, p_token: player.token })

export const question = (token, slot, prompt = `Question ${slot}?`, correct = 1) =>
  rpc('save_question', {
    p_token: token, p_slot: slot, p_prompt: prompt,
    p_options: ['Right', 'Wrong', 'Also wrong'], p_correct: correct,
  })

/** A room whose first player is the host. Everyone has written both questions. */
export async function lobby(names = ['Ayesha', 'Bilal', 'Chand']) {
  const host = await rpc('create_room', { p_name: names[0] })
  const rest = await Promise.all(
    names.slice(1).map((p_name) => rpc('join_room', { p_code: host.code, p_name })),
  )
  const players = [host, ...rest]
  await Promise.all(players.flatMap((p, i) => [1, 2].map((slot) => question(p.token, slot, `${names[i]} ${slot}`))))
  const { players: list } = await state(host)
  return players.map((p, i) => ({ ...p, name: names[i], id: list.find((x) => x.name === names[i]).id }))
}

export const pick = (player, turn, choice) => rpc('submit_pick', { p_token: player.token, p_turn: turn, ...choice })
