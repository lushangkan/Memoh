import { parse } from 'toml'
import { readFileSync } from 'fs'
import type { Config } from './types.ts'

export const loadConfig = (path: string = './config.toml'): Config => {
  const config = parse(readFileSync(path, 'utf-8'))
  return config satisfies Config
}

export const getHttpProxy = (config: Config): string | undefined => {
  const proxy = config.http_proxy?.trim()
  return proxy ? proxy : undefined
}

const extractHost = (raw?: string): string | undefined => {
  const value = raw?.trim()
  if (!value) return undefined
  if (value.startsWith(':')) return '127.0.0.1'
  try {
    const normalized = /^https?:\/\//i.test(value) ? value : `http://${value}`
    return new URL(normalized).hostname || undefined
  } catch {
    return value.split(':', 1)[0] || undefined
  }
}

const mergeNoProxy = (...values: Array<string | undefined>): string | undefined => {
  const parts = new Set<string>()
  for (const value of values) {
    for (const part of (value ?? '').split(',')) {
      const host = part.trim()
      if (host) parts.add(host)
    }
  }
  return parts.size > 0 ? Array.from(parts).join(',') : undefined
}

export const applyHttpProxyEnvironment = (config: Config): void => {
  const proxy = getHttpProxy(config)
  if (!proxy) return

  process.env.HTTP_PROXY = proxy
  process.env.HTTPS_PROXY = proxy
  process.env.http_proxy = proxy
  process.env.https_proxy = proxy

  const noProxy = mergeNoProxy(
    process.env.NO_PROXY,
    process.env.no_proxy,
    'localhost',
    '127.0.0.1',
    '::1',
    config.agent_gateway?.host,
    config.browser_gateway?.host,
    extractHost(config.agent_gateway?.server_addr || config.server?.addr),
  )
  if (!noProxy) return
  process.env.NO_PROXY = noProxy
  process.env.no_proxy = noProxy
}

export const getBaseUrl = (config: Config) => {
  const rawAddr = (config.agent_gateway?.server_addr || config.server?.addr || '').trim()

  if (!rawAddr) {
    return 'http://127.0.0.1'
  }

  if (rawAddr.startsWith('http://') || rawAddr.startsWith('https://')) {
    return rawAddr.replace(/\/+$/, '')
  }

  if (rawAddr.startsWith(':')) {
    return `http://127.0.0.1${rawAddr}`
  }

  return `http://${rawAddr}`
}

export * from './types.ts'
