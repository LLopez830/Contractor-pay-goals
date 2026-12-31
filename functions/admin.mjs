// Team view and pay-level settings. Only accounts with the admin role can call it.
import { getUser } from '@netlify/identity'
import { getStore } from '@netlify/blobs'

const rolesOf = u => (u?.roles || u?.app_metadata?.roles || u?.appMetadata?.roles || []).map(r => String(r).trim().toLowerCase())
const levelKey = email => `levels/${encodeURIComponent(String(email).trim().toLowerCase())}`

export default async (req) => {
  const user = await getUser()
  if (!user) return Response.json({ error: 'Please sign in again.' }, { status: 401 })
  if (!rolesOf(user).includes('admin')) return Response.json({ error: 'Admins only.' }, { status: 403 })

  const store = getStore('rep-logs')

  if (req.method === 'GET') {
    const [repList, levelList] = await Promise.all([store.list({ prefix: 'reps/' }), store.list({ prefix: 'levels/' })])
    const get = b => store.get(b.key, { type: 'json', consistency: 'strong' })
    const reps = (await Promise.all(repList.blobs.map(get))).filter(Boolean)
    const levels = (await Promise.all(levelList.blobs.map(get))).filter(Boolean)
    return Response.json({ reps, levels })
  }

  // Set (or clear) a rep's starting deals-sold count, which sets their pay level.
  if (req.method === 'PUT') {
    let body
    try { body = await req.json() } catch { return Response.json({ error: 'Bad data.' }, { status: 400 }) }
    const email = String(body?.email || '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ error: 'Enter a valid email.' }, { status: 400 })
    if (body?.prior === null) {
      await store.delete(levelKey(email))
      return Response.json({ ok: true, cleared: true })
    }
    const prior = Math.round(Number(body?.prior))
    const priorA = Math.round(Number(body?.priorA ?? 0))
    const bad = n => !Number.isFinite(n) || n < 0 || n > 100000
    if (bad(prior) || bad(priorA)) return Response.json({ error: 'Enter counts of 0 or more.' }, { status: 400 })
    // prior = sales already made (commission % level); priorA = sold appointments already set (marketer pay level)
    const level = { email, prior, priorA, setBy: user.email, updated: new Date().toISOString() }
    await store.setJSON(levelKey(email), level)
    return Response.json({ ok: true, level })
  }

  return new Response('Method not allowed', { status: 405 })
}

export const config = { path: '/api/admin' }
