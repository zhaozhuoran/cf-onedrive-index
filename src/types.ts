export interface Bindings {
  DB: D1Database
  CLIENT_ID: string
  CLIENT_SECRET: string
  REDIRECT_URI: string
  ADMIN_PASSWORD: string
  BASE_DIRECTORY?: string
  SITE_TITLE?: string
}

export interface TokenRecord {
  id: string
  access_token: string
  refresh_token: string
  expires_at: number
  scope: string | null
  updated_at: number
}
