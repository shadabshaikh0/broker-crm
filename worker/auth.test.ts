import { beforeEach, describe, expect, it, vi } from 'vitest'
import { handleAuth, type Env } from './auth'

const env: Env = { GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret', COOKIE_KEY: 'test-key' }
const site = 'https://app.test'
const DRIVE = 'https://www.googleapis.com/auth/drive.file'

let granted = `openid email ${DRIVE}`
let revoked: string[] = []
let dead = false

beforeEach(() => {
  granted = `openid email ${DRIVE}`
  revoked = []
  dead = false
  vi.useRealTimers()
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const params = init.body as URLSearchParams
    if (url.endsWith('/revoke')) return (revoked.push(params.get('token')!), new Response(''))
    if (params.get('grant_type') === 'authorization_code') {
      const id_token = `x.${btoa(JSON.stringify({ sub: 'u1', email: 'asha@example.test' }))}.y`
      return Response.json({ refresh_token: 'long-lived', scope: granted, id_token })
    }
    return dead ? Response.json({ error: 'invalid_grant' }, { status: 400 }) : Response.json({ access_token: 'short', expires_in: 3599 })
  })
})

const request = (path: string, cookies = '', method = 'GET', origin = site, body?: unknown) =>
  handleAuth(new Request(site + path, {
    method, headers: { Cookie: cookies, Origin: origin }, body: body ? JSON.stringify(body) : undefined,
  }), env)
const pair = (setCookie: string) => setCookie.split(';')[0]

async function signIn() {
  const login = await request('/api/auth/login')
  const state = new URL(login.headers.get('Location')!).searchParams.get('state')!
  const flow = pair(login.headers.getSetCookie()[0])
  return request(`/api/auth/callback?code=c&state=${state}`, flow)
}
const sessionOf = (res: Response) => pair(res.headers.getSetCookie().find((c) => c.startsWith('crm_session='))!)

describe('sign-in server', () => {
  it('asks Google only for the app files, with PKCE', async () => {
    const to = new URL((await request('/api/auth/login')).headers.get('Location')!)
    expect(to.searchParams.get('scope')).toBe(`openid email ${DRIVE}`)
    expect(to.searchParams.get('code_challenge_method')).toBe('S256')
    expect(to.searchParams.get('redirect_uri')).toBe(`${site}/api/auth/callback`)
  })
  it('sets an unreadable, encrypted cookie for 30 days', async () => {
    const set = (await signIn()).headers.getSetCookie().find((c) => c.startsWith('crm_session='))!
    for (const part of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/api/auth', 'Max-Age=2592000']) expect(set).toContain(part)
    expect(set).not.toContain('long-lived')
  })
  it('gives short-lived access and never the long-lived key', async () => {
    const res = await request('/api/auth/token', sessionOf(await signIn()), 'POST')
    const text = await res.text()
    expect(JSON.parse(text)).toMatchObject({ token: 'short', sub: 'u1', email: 'asha@example.test' })
    expect(text).not.toContain('long-lived')
    expect(res.headers.getSetCookie()[0]).toContain('Max-Age=2592000')
  })
  it('refuses a forged answer, another website, a tampered cookie and an old one', async () => {
    expect((await request('/api/auth/callback?code=c&state=wrong', 'crm_flow=right.v')).headers.get('Location')).toBe('/settings?auth=failed')
    const session = sessionOf(await signIn())
    expect((await request('/api/auth/token', session, 'POST', 'https://evil.test')).status).toBe(403)
    expect((await request('/api/auth/token', `${session}x`, 'POST')).status).toBe(401)
    vi.useFakeTimers({ now: Date.now() + 31 * 86_400_000 })
    expect((await request('/api/auth/token', session, 'POST')).status).toBe(401)
  })
  it('stops when the broker unticks file access or Google ends the key', async () => {
    const session = sessionOf(await signIn())
    dead = true
    const res = await request('/api/auth/token', session, 'POST')
    expect(res.status).toBe(401)
    expect(res.headers.getSetCookie()[0]).toContain('Max-Age=0')
    granted = 'openid email'
    expect((await signIn()).headers.get('Location')).toBe('/settings?auth=no_access')
  })
  it('cancels access at Google only when asked to disconnect', async () => {
    const session = sessionOf(await signIn())
    await request('/api/auth/logout', session, 'POST', site, {})
    expect(revoked).toEqual([])
    const res = await request('/api/auth/logout', session, 'POST', site, { disconnect: true })
    expect(revoked).toEqual(['long-lived'])
    expect(res.headers.getSetCookie()[0]).toContain('Max-Age=0')
  })
  it('stays off until the secrets are set', async () => {
    expect((await handleAuth(new Request(`${site}/api/auth/login`), {})).status).toBe(501)
  })
})
