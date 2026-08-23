import { Context, MiddlewareHandler } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { Bindings } from '../types'

const ADMIN_COOKIE_NAME = 'cf_onedrive_admin_session'

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(password + '-cf-onedrive-salt')
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function createAdminSession(c: Context<{ Bindings: Bindings }>, adminPassword: string) {
  const hash = await hashPassword(adminPassword)
  setCookie(c, ADMIN_COOKIE_NAME, hash, {
    httpOnly: true,
    secure: c.req.url.startsWith('https:'),
    sameSite: 'Lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 7 days
  })
}

export function clearAdminSession(c: Context<{ Bindings: Bindings }>) {
  deleteCookie(c, ADMIN_COOKIE_NAME, { path: '/' })
}

export async function isAdminAuthenticated(c: Context<{ Bindings: Bindings }>): Promise<boolean> {
  const cookieValue = getCookie(c, ADMIN_COOKIE_NAME)
  if (!cookieValue) return false

  const adminPassword = c.env.ADMIN_PASSWORD
  if (!adminPassword) return false

  const expectedHash = await hashPassword(adminPassword)
  return cookieValue === expectedHash
}

const FOLDER_PASSWORD_COOKIE_PREFIX = 'cf_onedrive_folder_pass_'

function sanitizeCookiePathKey(path: string): string {
  return encodeURIComponent(path).replace(/[^a-zA-Z0-9_]/g, '_')
}

export function setFolderAuth(c: Context<{ Bindings: Bindings }>, folderPath: string) {
  const cookieName = FOLDER_PASSWORD_COOKIE_PREFIX + sanitizeCookiePathKey(folderPath)
  setCookie(c, cookieName, '1', {
    httpOnly: true,
    secure: c.req.url.startsWith('https:'),
    sameSite: 'Lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 7 days
  })
}

export function isFolderAuthenticated(c: Context<{ Bindings: Bindings }>, folderPath: string): boolean {
  const cookieName = FOLDER_PASSWORD_COOKIE_PREFIX + sanitizeCookiePathKey(folderPath)
  return getCookie(c, cookieName) === '1'
}

export const adminAuthMiddleware: MiddlewareHandler<{ Bindings: Bindings }> = async (c, next) => {
  const authenticated = await isAdminAuthenticated(c)
  if (!authenticated) {
    return c.redirect('/admin/login')
  }
  await next()
}
