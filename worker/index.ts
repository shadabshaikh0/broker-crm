import { handleAuth, type Env } from './auth'

export default {
  fetch(req: Request, env: Env & { ASSETS: { fetch(req: Request): Promise<Response> } }) {
    return new URL(req.url).pathname.startsWith('/api/') ? handleAuth(req, env) : env.ASSETS.fetch(req)
  },
}
