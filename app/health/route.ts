// GET /health       is the web server up? Cheap, so a monitor can call it often.
// GET /health?db=1  is the database up too? This wakes a sleeping backend and uses
//                   the plan's compute hours, so call it by hand or rarely.

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const report: Record<string, unknown> = { status: 'ok', time: new Date().toISOString() }

  if (new URL(request.url).searchParams.has('db')) {
    const started = performance.now()
    const up = await fetch(`${process.env.AMPLIFY_BACKEND_URL}/rest/rpc/ping`, {
      method: 'POST',
      headers: {
        apikey: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!,
        'content-type': 'application/json',
      },
      body: '{}',
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    }).then((res) => res.ok, () => false)
    report.database = up ? 'ok' : 'down'
    report.databaseMs = Math.round(performance.now() - started)
    if (!up) report.status = 'down'
  }

  const ok = report.status === 'ok'
  console[ok ? 'info' : 'error'](JSON.stringify({ event: 'health', ...report }))
  return Response.json(report, { status: ok ? 200 : 503, headers: { 'cache-control': 'no-store' } })
}
