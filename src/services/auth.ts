import { Bindings, TokenRecord } from '../types'

const AUTH_URL = 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize'
const TOKEN_URL = 'https://login.microsoftonline.com/common/oauth2/v2.0/token'
const SCOPES = 'offline_access Files.Read.All User.Read'

export function getAuthorizationUrl(env: Bindings, state: string): string {
  const params = new URLSearchParams({
    client_id: env.CLIENT_ID,
    response_type: 'code',
    redirect_uri: env.REDIRECT_URI,
    response_mode: 'query',
    scope: SCOPES,
    state: state,
  })
  return `${AUTH_URL}?${params.toString()}`
}

export async function exchangeCodeForTokens(
  env: Bindings,
  code: string
): Promise<{ access_token: string; refresh_token: string; expires_in: number; scope: string }> {
  const body = new URLSearchParams({
    client_id: env.CLIENT_ID,
    client_secret: env.CLIENT_SECRET,
    grant_type: 'authorization_code',
    code: code,
    redirect_uri: env.REDIRECT_URI,
  })

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  })

  if (!res.ok) {
    const errorText = await res.text()
    throw new Error(`Failed to exchange authorization code: ${res.status} ${errorText}`)
  }

  const data = (await res.json()) as {
    access_token: string
    refresh_token: string
    expires_in: number
    scope: string
  }

  return data
}

export async function refreshAccessToken(
  env: Bindings,
  refreshToken: string
): Promise<{ access_token: string; refresh_token: string; expires_in: number; scope: string }> {
  const body = new URLSearchParams({
    client_id: env.CLIENT_ID,
    client_secret: env.CLIENT_SECRET,
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  })

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  })

  if (!res.ok) {
    const errorText = await res.text()
    throw new Error(`Failed to refresh access token: ${res.status} ${errorText}`)
  }

  const data = (await res.json()) as {
    access_token: string
    refresh_token: string
    expires_in: number
    scope: string
  }

  return data
}

export async function saveTokens(
  db: D1Database,
  tokens: { access_token: string; refresh_token: string; expires_in: number; scope?: string }
): Promise<void> {
  const now = Math.floor(Date.now() / 1000)
  const expires_at = now + tokens.expires_in - 60 // 60 sec buffer

  await db
    .prepare(
      `INSERT INTO tokens (id, access_token, refresh_token, expires_at, scope, updated_at)
       VALUES ('onedrive_auth', ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         access_token = excluded.access_token,
         refresh_token = excluded.refresh_token,
         expires_at = excluded.expires_at,
         scope = excluded.scope,
         updated_at = excluded.updated_at`
    )
    .bind(tokens.access_token, tokens.refresh_token, expires_at, tokens.scope || null, now)
    .run()
}

export async function getValidAccessToken(env: Bindings): Promise<string | null> {
  const record = await env.DB.prepare(`SELECT * FROM tokens WHERE id = 'onedrive_auth'`).first<TokenRecord>()
  if (!record) {
    return null
  }

  const now = Math.floor(Date.now() / 1000)
  if (record.expires_at > now) {
    return record.access_token
  }

  // Token expired, attempt refresh
  try {
    const refreshed = await refreshAccessToken(env, record.refresh_token)
    await saveTokens(env.DB, refreshed)
    return refreshed.access_token
  } catch (err) {
    console.error('Error refreshing token:', err)
    return null
  }
}
