import { Elysia } from 'elysia'
import { storage } from '../storage'
import { z } from 'zod'
import { BrowserContextConfigModel } from '../models'
import { getBrowser } from '../browser'
import { actionModule } from './action'

const getGlobalProxy = () => {
  const raw = process.env.HTTP_PROXY?.trim() || process.env.http_proxy?.trim()
  if (!raw) return undefined
  try {
    const parsed = new URL(raw)
    const proxy = {
      server: `${parsed.protocol}//${parsed.host}`,
      username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
      password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
    }
    return proxy
  } catch {
    return { server: raw }
  }
}

export const contextModule = new Elysia({ prefix: '/context' })
  .use(actionModule)
  .get('/:id/exists', ({ params }) => {
    return { exists: storage.has(params.id) }
  })
  .get('/', ({ query }) => {
    const { id } = query
    const entry = storage.get(id)
    if (!entry) return null
    return { id: entry.id, name: entry.name, core: entry.core, config: entry.config }
  }, {
    query: z.object({
      id: z.string(),
    }),
  })
  .post(
    '/',
    async ({ body }) => {
      const { name, config, id } = body
      const core = config.core ?? 'chromium'
      const browser = getBrowser(core)
      const context = await browser.newContext({
        viewport: config.viewport,
        userAgent: config.userAgent,
        deviceScaleFactor: config.deviceScaleFactor,
        isMobile: config.isMobile,
        locale: config.locale,
        timezoneId: config.timezoneId,
        geolocation: config.geolocation,
        permissions: config.permissions,
        extraHTTPHeaders: config.extraHTTPHeaders,
        ignoreHTTPSErrors: config.ignoreHTTPSErrors,
        proxy: config.proxy ?? getGlobalProxy(),
      })
      storage.set(id, { id, name, core, context, config })
      return { id, name, core, config }
    },
    {
      body: z.object({
        name: z.string().default(''),
        config: BrowserContextConfigModel.default({}),
        id: z.string().default(crypto.randomUUID()),
      }),
    },
  )
  .delete('/:id', async ({ params }) => {
    const entry = storage.get(params.id)
    if (entry) {
      await entry.context.close()
      storage.delete(params.id)
    }
    return { success: true }
  })
