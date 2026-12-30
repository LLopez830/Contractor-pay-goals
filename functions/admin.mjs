// Returns every rep's log. Only accounts with the admin role can call it.
import { getUser } from '@netlify/identity'
import { getStore } from '@netlify/blobs'

const rolesOf = u => (u?.roles || u?.app_metadata?.roles || u?.appMetadata?.roles || []).map(r => String(r).trim().toLowerCase())

export default async () => {
  const user = await getUser()
  if (!user) return Response.json({ error: 'Please sign in again.' }, { status: 401 })
  if (!rolesOf(user).includes('admin')) return Response.json({ error: 'Admins only.' }, { status: 403 })

  const store = getStore('rep-logs')
  const { blobs } = await store.list({ prefix: 'reps/' })
  const reps = (await Promise.all(blobs.map(b => store.get(b.key, { type: 'json', consistency: 'strong' })))).filter(Boolean)
  return Response.json({ reps })
}

export const config = { path: '/api/admin' }
