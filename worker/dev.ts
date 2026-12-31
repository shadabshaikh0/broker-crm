// Runs the same sign-in routes inside `npm run dev`, with secrets read from .dev.vars.
import { existsSync, readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { handleAuth, type Env } from './auth.ts'

export const devAuth = (): Plugin => ({
  name: 'dev-auth',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith('/api/')) return next()
      try {
        const env: Env = existsSync('.dev.vars')
          ? Object.fromEntries(
              readFileSync('.dev.vars', 'utf8').split('\n')
                .map((line) => line.match(/^\s*([A-Z_]+)\s*=\s*"?(.*?)"?\s*$/))
                .flatMap((m) => (m ? [[m[1], m[2]]] : [])),
            )
          : {}
        const chunks: Buffer[] = []
        for await (const chunk of req) chunks.push(chunk as Buffer)
        const answer = await handleAuth(
          new Request(`http://${req.headers.host}${req.url}`, {
            method: req.method,
            headers: req.headers as Record<string, string>,
            body: chunks.length ? Buffer.concat(chunks) : undefined,
          }),
          env,
        )
        res.statusCode = answer.status
        answer.headers.forEach((value, name) => name !== 'set-cookie' && res.setHeader(name, value))
        const cookies = answer.headers.getSetCookie()
        if (cookies.length) res.setHeader('Set-Cookie', cookies)
        res.end(await answer.text())
      } catch (error) {
        next(error)
      }
    })
  },
})
