// Saves and loads one rep's goal-tracker log. Each rep can only read and write their own.
import { getUser } from '@netlify/identity'
import { getStore } from '@netlify/blobs'

const ALLOWED = ['rep', 'admin']
const rolesOf = u => (u?.roles || u?.app_metadata?.roles || u?.appMetadata?.roles || []).map(r => String(r).trim().toLowerCase())
const nameOf = u => u?.name || u?.user_metadata?.full_name || u?.userMetadata?.full_name || u?.metadata?.full_name || ''

const cleanDeal = d => ({
  id: Number(d?.id) || Date.now(),
  date: /^\d{4}-\d{2}-\d{2}$/.test(d?.date) ? d.date : '',
  name: String(d?.name || '').slice(0, 40),
  role: ['set', 'both', 'sell'].includes(d?.role) ? d.role : 'set',
  sold: !!d?.sold,
  price: Math.max(0, Number(d?.price) || 0),
  pct: Math.max(0, Math.min(200, Number(d?.pct) || 0)),
  funded: Math.max(0, Number(d?.funded) || 0),
})

export default async (req) => {
  const user = await getUser()
  if (!user) return Response.json({ error: 'Please sign in again.' }, { status: 401 })
  const roles = rolesOf(user)
  if (!roles.some(r => ALLOWED.includes(r))) return Response.json({ error: 'Not approved.' }, { status: 403 })

  const store = getStore('rep-logs')
  const key = `reps/${user.id}`
  const me = { email: user.email, isAdmin: roles.includes('admin') }
  // A pay level set by an admin wins over whatever the rep entered.
  const level = await store.get(`levels/${encodeURIComponent(String(user.email).trim().toLowerCase())}`, { type: 'json', consistency: 'strong' })
  const lockedPrior = level && Number.isFinite(level.prior) ? level.prior : null
  const lockedPriorA = level && Number.isFinite(level.priorA) ? level.priorA : (lockedPrior !== null ? 0 : null)

  if (req.method === 'GET') {
    const doc = await store.get(key, { type: 'json', consistency: 'strong' })
    if (doc && lockedPrior !== null) { doc.prior = lockedPrior; doc.priorA = lockedPriorA }
    return Response.json({ me, doc: doc || null, lockedPrior, lockedPriorA })
  }

  if (req.method === 'PUT') {
    let body
    try { body = await req.json() } catch { return Response.json({ error: 'Bad data.' }, { status: 400 }) }
    const deals = (Array.isArray(body?.deals) ? body.deals : []).slice(0, 5000).map(cleanDeal).filter(d => d.date)
    const goals = {}
    for (const [k, v] of Object.entries(body?.goals || {}).slice(0, 240)) {
      if (/^\d{4}-\d{2}$/.test(k)) goals[k] = { income: Number(v?.income) || 0, deals: Number(v?.deals) || 0, appts: Number(v?.appts) || 0 }
    }
    const doc = {
      email: user.email,
      name: nameOf(user),
      prior: lockedPrior !== null ? lockedPrior : Math.max(0, Number(body?.prior) || 0),
      priorA: lockedPrior !== null ? lockedPriorA : Math.max(0, Number(body?.priorA) || 0),
      goals,
      deals,
      updated: new Date().toISOString(),
    }
    await store.setJSON(key, doc)
    return Response.json({ ok: true, me, lockedPrior, lockedPriorA })
  }

  return new Response('Method not allowed', { status: 405 })
}

export const config = { path: '/api/log' }
