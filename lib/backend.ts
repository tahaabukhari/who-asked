// Every call goes from the browser straight to the Amplify data API, which runs one
// of the functions in migrations/. There is no login: a player's token is an argument.

export class BackendError extends Error {}

export async function rpc<T = void>(
  name: string,
  args: Record<string, unknown> = {},
  // Polls pass 1 and a short timeout: the next poll is their retry.
  { attempts = 4, timeout = 15_000 } = {},
): Promise<T> {
  // An idle backend goes to sleep and takes a few seconds to wake, so try again.
  for (let attempt = 1; ; attempt++) {
    const last = attempt === attempts
    try {
      const res = await fetch(`${process.env.AMPLIFY_BACKEND_URL}/rest/rpc/${name}`, {
        method: 'POST',
        headers: {
          apikey: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!,
          'content-type': 'application/json',
        },
        body: JSON.stringify(args),
        signal: AbortSignal.timeout(timeout),
      })
      if (res.ok) return (res.status === 204 ? undefined : await res.json()) as T
      const body = await res.json().catch(() => null)
      // P0001 is a message that the game rules wrote for the player
      if (body?.code === 'P0001') throw new BackendError(body.message)
      if (last || (res.status < 500 && res.status !== 429)) {
        throw new BackendError('The game server had a problem. Try again.')
      }
    } catch (error) {
      if (error instanceof BackendError) throw error
      if (last) throw new BackendError("Can't reach the game. Check your connection.")
    }
    await new Promise((done) => setTimeout(done, 350 * 2 ** attempt))
  }
}
