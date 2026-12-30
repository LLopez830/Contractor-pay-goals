# Contractor pay & goals

- `site/index.html` – sign-in page (Netlify Identity, invite only)
- `site/tools.html` – pay calculator, goal tracker and admin tab (served at `/tools`, approved roles only)
- `site/_redirects` – lets only `rep` / `admin` roles open `/tools`
- `functions/log.mjs` – saves each rep's log (`/api/log`)
- `functions/admin.mjs` – team view for admins (`/api/admin`)

Approve a rep: Netlify → Identity → Invite users, then give them the `rep` role.
Revoke: delete the user in Netlify → Identity.
