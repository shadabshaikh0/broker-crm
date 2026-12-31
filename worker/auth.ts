// Google sign-in for the app. Nothing is stored on the server: the long-lived Google key lives,
// encrypted, in a cookie that page scripts cannot read.

export interface Env {
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  COOKIE_KEY?: string
}

const DRIVE = 'https://www.googleapis.com/auth/drive.file'
const SESSION = 'crm_session'
const FLOW = 'crm_flow'
/** Restarts every time the app asks for access. */
const SESSION_SECONDS = 30 * 24 * 60 * 60

interface Session { refresh: string; sub: string; email: string; until: number }

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unbase64url = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)))
const sha256 = async (text: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))

async function cipherKey(env: Env) {
  return crypto.subtle.importKey('raw', await sha256(env.COOKIE_KEY!), 'AES-GCM', false, ['encrypt', 'decrypt'])
}

async function seal(env: Env, session: Session): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cipherKey(env), new TextEncoder().encode(JSON.stringify(session)))
  return `${base64url(iv)}.${base64url(new Uint8Array(data))}`
}

async function unseal(env: Env, value: string | undefined): Promise<Session | undefined> {
  if (!value) return
  try {
    const [iv, data] = value.split('.').map(unbase64url)
    const text = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await cipherKey(env), data)
    const session = JSON.parse(new TextDecoder().decode(text)) as Session
    return session.until > Date.now() ? session : undefined
  } catch {
    return
  }
}

const readCookie = (req: Request, name: string) =>
  req.headers.get('Cookie')?.split(/;\s*/).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1)

function cookie(url: URL, name: string, value: string, maxAge: number) {
  const secure = url.protocol === 'https:' ? '; Secure' : ''
  return `${name}=${value}; Path=/api/auth; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`
}

const headers = () => new Headers({ 'Cache-Control': 'no-store' })

function reply(body: unknown, status = 200, setCookie?: string) {
  const h = headers()
  if (setCookie) h.append('Set-Cookie', setCookie)
  return Response.json(body, { status, headers: h })
}

function redirect(to: string, ...cookies: string[]) {
  const h = headers()
  h.set('Location', to)
  cookies.forEach((c) => h.append('Set-Cookie', c))
  return new Response(null, { status: 302, headers: h })
}

const google = (env: Env, params: Record<string, string>) =>
  fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID!, client_secret: env.GOOGLE_CLIENT_SECRET!, ...params }),
  })

async function login(env: Env, url: URL) {
  const state = random()
  const verifier = random()
  const query = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID!,
    redirect_uri: `${url.origin}/api/auth/callback`,
    response_type: 'code',
    scope: `openid email ${DRIVE}`,
    // Without these two Google gives no long-lived key.
    access_type: 'offline',
    prompt: 'consent',
    state,
    code_challenge: base64url(await sha256(verifier)),
    code_challenge_method: 'S256',
  })
  return redirect(`https://accounts.google.com/o/oauth2/v2/auth?${query}`, cookie(url, FLOW, `${state}.${verifier}`, 600))
}

async function callback(req: Request, env: Env, url: URL) {
  const done = cookie(url, FLOW, '', 0)
  const failed = (why: string) => redirect(`/settings?auth=${why}`, done)
  const [state, verifier] = readCookie(req, FLOW)?.split('.') ?? []
  const code = url.searchParams.get('code')
  // The state ties this answer to the browser that started the sign-in.
  if (!code || !state || url.searchParams.get('state') !== state) return failed('failed')

  const res = await google(env, {
    code, code_verifier: verifier, grant_type: 'authorization_code', redirect_uri: `${url.origin}/api/auth/callback`,
  })
  if (!res.ok) return failed('failed')
  const tokens = (await res.json()) as { refresh_token?: string; scope?: string; id_token?: string }
  // Google lets people untick the file permission.
  if (!tokens.scope?.split(' ').includes(DRIVE)) return failed('no_access')
  if (!tokens.refresh_token || !tokens.id_token) return failed('failed')
  // Received straight from Google over TLS, so the payload can be read as it is.
  const who = JSON.parse(new TextDecoder().decode(unbase64url(tokens.id_token.split('.')[1]))) as { sub: string; email: string }

  const session = { refresh: tokens.refresh_token, sub: who.sub, email: who.email, until: Date.now() + SESSION_SECONDS * 1000 }
  return redirect('/settings', done, cookie(url, SESSION, await seal(env, session), SESSION_SECONDS))
}

async function accessToken(req: Request, env: Env, url: URL) {
  const session = await unseal(env, readCookie(req, SESSION))
  if (!session) return reply({ error: 'signed_out' }, 401)
  const res = await google(env, { refresh_token: session.refresh, grant_type: 'refresh_token' })
  const body = (await res.json()) as { access_token?: string; expires_in?: number; error?: string }
  if (body.error === 'invalid_grant') return reply({ error: 'signed_out' }, 401, cookie(url, SESSION, '', 0))
  if (!res.ok || !body.access_token) return reply({ error: 'google_unavailable' }, 502)
  const renewed = await seal(env, { ...session, until: Date.now() + SESSION_SECONDS * 1000 })
  return reply(
    { token: body.access_token, expiresIn: body.expires_in, sub: session.sub, email: session.email },
    200,
    cookie(url, SESSION, renewed, SESSION_SECONDS),
  )
}

async function logout(req: Request, env: Env, url: URL) {
  const { disconnect } = (await req.json().catch(() => ({}))) as { disconnect?: boolean }
  if (disconnect) {
    const session = await unseal(env, readCookie(req, SESSION))
    if (session) {
      const res = await fetch('https://oauth2.googleapis.com/revoke', {
        method: 'POST', body: new URLSearchParams({ token: session.refresh }),
      })
      // 400 means Google had already dropped it.
      if (!res.ok && res.status !== 400) return reply({ error: 'google_unavailable' }, 502)
    }
  }
  return reply({ ok: true }, 200, cookie(url, SESSION, '', 0))
}

export async function handleAuth(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url)
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.COOKIE_KEY) return reply({ error: 'not_configured' }, 501)
  const route = `${req.method} ${url.pathname}`
  if (route === 'GET /api/auth/login') return login(env, url)
  if (route === 'GET /api/auth/callback') return callback(req, env, url)
  // Another website must not be able to use the cookie.
  if (req.method === 'POST' && req.headers.get('Origin') !== url.origin) return reply({ error: 'forbidden' }, 403)
  if (route === 'POST /api/auth/token') return accessToken(req, env, url)
  if (route === 'POST /api/auth/logout') return logout(req, env, url)
  return reply({ error: 'not_found' }, 404)
}
