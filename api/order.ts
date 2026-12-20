// CONTRACT — owner: shop agent. Vercel serverless function: POST /api/order
// `.js` specifiers resolve to the .ts sources under TS "bundler" resolution and stay valid as Node ESM after transpiling.
import { handleOrder } from './_lib/handleOrder.js'

const MAX_BODY = 16 * 1024

export async function POST(request: Request): Promise<Response> {
  let payload: unknown = null
  try {
    const raw = await request.text()
    if (raw.length > MAX_BODY) return Response.json({ ok: false, error: 'too_large' }, { status: 413 })
    payload = JSON.parse(raw)
  } catch { /* invalid json → handled by handleOrder as a validation error */ }
  const { status, body } = await handleOrder(payload, process.env)
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

const notAllowed = () => Response.json({ ok: false, error: 'method_not_allowed' }, { status: 405, headers: { Allow: 'POST' } })
export const GET = notAllowed
export const PUT = notAllowed
export const PATCH = notAllowed
export const DELETE = notAllowed
