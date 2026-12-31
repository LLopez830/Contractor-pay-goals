// Team totals for one month, for any approved rep. Counts only: no prices, pay or commissions.
import { getUser } from '@netlify/identity'
import { getStore } from '@netlify/blobs'

const ALLOWED = ['rep', 'admin']
const rolesOf = u => (u?.roles || u?.app_metadata?.roles || u?.appMetadata?.roles || []).map(r => String(r).trim().toLowerCase())

export default async (req) => {
  const user = await getUser()
  if (!user) return Response.json({ error: 'Please sign in again.' }, { status: 401 })
  if (!rolesOf(user).some(r => ALLOWED.includes(r))) return Response.json({ error: 'Not approved.' }, { status: 403 })

  const month = new URL(req.url).searchParams.get('month') || ''
  if (!/^\d{4}-\d{2}$/.test(month)) return Response.json({ error: 'Pick a month.' }, { status: 400 })

  const store = getStore('rep-logs')
  const { blobs } = await store.list({ prefix: 'reps/' })
  const docs = (await Promise.all(blobs.map(b => store.get(b.key, { type: 'json' })))).filter(Boolean)

  const t = { sales: 0, soldAppts: 0, apptsSet: 0, ran: 0, activeReps: 0, reps: docs.length }
  for (const doc of docs) {
    const mine = (doc.deals || []).filter(d => String(d.date || '').startsWith(month))
    if (mine.length) t.activeReps++
    for (const d of mine) {
      if (d.role !== 'sell') t.apptsSet++
      if (d.role !== 'set') t.ran++
      if (d.sold && d.role !== 'set') t.sales++
      if (d.sold && d.role !== 'sell') t.soldAppts++
    }
  }
  return Response.json({ month, team: t })
}

export const config = { path: '/api/team' }
