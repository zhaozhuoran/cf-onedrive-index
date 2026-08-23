import { Hono } from 'hono'
import { marked } from 'marked'
import { Bindings } from './types'
import {
  adminAuthMiddleware,
  createAdminSession,
  clearAdminSession,
  isAdminAuthenticated,
  isFolderAuthenticated,
  setFolderAuth,
} from './services/session'
import { getAuthorizationUrl, exchangeCodeForTokens, saveTokens, getValidAccessToken } from './services/auth'
import {
  fetchDriveItem,
  listFolderChildren,
  getFileDownloadUrl,
  sanitizePath,
  combinePaths,
  checkFolderPassword,
  fetchFileContent,
  searchDriveItems,
} from './services/onedrive'
import { Layout } from './components/Layout'
import { Breadcrumb } from './components/Breadcrumb'
import { FileList } from './components/FileList'
import { FilePreview } from './components/FilePreview'

const app = new Hono<{ Bindings: Bindings }>()

// Helper for random state string in OAuth
function generateState(): string {
  const array = new Uint8Array(16)
  crypto.getRandomValues(array)
  return Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

// Global security headers middleware
app.use('*', async (c, next) => {
  await next()
  c.header('X-Content-Type-Options', 'nosniff')
  c.header('X-Frame-Options', 'DENY')
  c.header('X-XSS-Protection', '1; mode=block')
})

// Search API Endpoint
app.get('/api/search', async (c) => {
  const q = c.req.query('q')
  if (!q) {
    return c.json({ items: [] })
  }

  try {
    const rawItems = await searchDriveItems(c.env, q)
    const baseDir = c.env.BASE_DIRECTORY || '/'

    const items = rawItems.map((item) => {
      let path = '/'
      if (item.parentReference?.path) {
        // parentReference.path format: /drive/root:/Public/subfolder
        const parentPath = item.parentReference.path.replace(/^.*root:?/, '')
        path = combinePaths(parentPath, item.name)
      } else {
        path = combinePaths('/', item.name)
      }

      // Strip base directory prefix if present
      if (baseDir !== '/' && path.startsWith(baseDir)) {
        path = path.slice(baseDir.length)
        if (!path.startsWith('/')) path = '/' + path
      }

      return {
        id: item.id,
        name: item.name,
        folder: item.folder,
        size: item.size,
        path: path,
      }
    })

    return c.json({ items })
  } catch (err: any) {
    return c.json({ error: err.message }, 500)
  }
})

// Direct download / raw route
app.get('/raw', async (c) => {
  const path = c.req.query('path')
  if (!path) {
    return c.text('Path query parameter is required', 400)
  }

  const cleanPath = sanitizePath(path)
  if (cleanPath.toLowerCase().endsWith('/.password') || cleanPath.toLowerCase() === '/.password') {
    return c.text('Access denied', 403)
  }

  // Check parent password protection
  const passCheck = await checkFolderPassword(c.env, cleanPath)
  if (passCheck.isProtected && passCheck.protectedPath && !isFolderAuthenticated(c, passCheck.protectedPath)) {
    return c.text('Folder authentication required', 401)
  }

  try {
    const downloadUrl = await getFileDownloadUrl(c.env, cleanPath)
    return c.redirect(downloadUrl)
  } catch (err: any) {
    return c.text(`Error retrieving download URL: ${err.message}`, 500)
  }
})

// Admin login page
app.get('/admin/login', async (c) => {
  const isAuth = await isAdminAuthenticated(c)
  if (isAuth) {
    return c.redirect('/admin')
  }

  const siteTitle = c.env.SITE_TITLE || 'CF OneDrive Index'
  return c.html(
    <Layout title="Admin Login" siteTitle={siteTitle}>
      <div class="max-w-md mx-auto my-12 bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
        <h2 class="text-xl font-bold text-gray-900 mb-4 text-center">Admin Authentication</h2>
        <form method="post" action="/admin/login" class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Admin Password</label>
            <input
              type="password"
              name="password"
              required
              class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
              placeholder="Enter ADMIN_PASSWORD"
            />
          </div>
          <button
            type="submit"
            class="w-full bg-indigo-600 text-white font-semibold py-2 px-4 rounded-md hover:bg-indigo-700 transition-colors text-sm"
          >
            Log In
          </button>
        </form>
      </div>
    </Layout>
  )
})

app.post('/admin/login', async (c) => {
  const body = await c.req.parseBody()
  const password = body.password as string

  if (password && password === c.env.ADMIN_PASSWORD) {
    await createAdminSession(c, password)
    return c.redirect('/admin')
  }

  const siteTitle = c.env.SITE_TITLE || 'CF OneDrive Index'
  return c.html(
    <Layout title="Admin Login" siteTitle={siteTitle}>
      <div class="max-w-md mx-auto my-12 bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
        <h2 class="text-xl font-bold text-gray-900 mb-4 text-center">Admin Authentication</h2>
        <div class="bg-red-50 text-red-700 p-3 rounded mb-4 text-sm">
          Invalid admin password. Please try again.
        </div>
        <form method="post" action="/admin/login" class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Admin Password</label>
            <input
              type="password"
              name="password"
              required
              class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            />
          </div>
          <button
            type="submit"
            class="w-full bg-indigo-600 text-white font-semibold py-2 px-4 rounded-md hover:bg-indigo-700 transition-colors text-sm"
          >
            Log In
          </button>
        </form>
      </div>
    </Layout>,
    401
  )
})

app.get('/admin/logout', (c) => {
  clearAdminSession(c)
  return c.redirect('/')
})

// Protected Admin Dashboard & OAuth Flow
app.get('/admin', adminAuthMiddleware, async (c) => {
  const token = await getValidAccessToken(c.env)
  const isConnected = !!token
  const siteTitle = c.env.SITE_TITLE || 'CF OneDrive Index'

  return c.html(
    <Layout title="Admin Dashboard" siteTitle={siteTitle} isAdmin={true}>
      <div class="max-w-2xl mx-auto my-8 bg-white p-6 rounded-lg border border-gray-200 shadow-sm space-y-6">
        <div>
          <h1 class="text-2xl font-bold text-gray-900">CF OneDrive Index Dashboard</h1>
          <p class="text-sm text-gray-500 mt-1">Manage OneDrive OAuth authentication and site settings.</p>
        </div>

        <div class="border-t border-gray-100 pt-4">
          <h2 class="text-base font-semibold text-gray-800 mb-2">OneDrive Authorization Status</h2>
          {isConnected ? (
            <div class="flex items-center justify-between p-4 bg-emerald-50 border border-emerald-200 rounded-lg">
              <div class="flex items-center gap-3">
                <i class="fa-solid fa-circle-check text-emerald-600 text-xl"></i>
                <div>
                  <div class="font-semibold text-emerald-900 text-sm">OneDrive Connected</div>
                  <div class="text-xs text-emerald-700">OAuth access tokens are active in D1.</div>
                </div>
              </div>
              <a
                href="/auth/login"
                class="px-3 py-1.5 text-xs font-medium text-indigo-700 bg-white border border-indigo-200 hover:bg-indigo-50 rounded"
              >
                Re-authorize
              </a>
            </div>
          ) : (
            <div class="p-4 bg-amber-50 border border-amber-200 rounded-lg space-y-3">
              <div class="flex items-center gap-3">
                <i class="fa-solid fa-triangle-exclamation text-amber-600 text-xl"></i>
                <div>
                  <div class="font-semibold text-amber-900 text-sm">OneDrive Not Connected</div>
                  <div class="text-xs text-amber-700">Authorize your Microsoft account to make files available.</div>
                </div>
              </div>
              <div>
                <a
                  href="/auth/login"
                  class="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-md transition-colors"
                >
                  <i class="fa-brands fa-microsoft"></i>
                  Connect OneDrive Account
                </a>
              </div>
            </div>
          )}
        </div>

        <div class="border-t border-gray-100 pt-4 text-xs text-gray-500 space-y-2">
          <div class="font-semibold text-gray-700">Active Settings Configuration:</div>
          <div>• Base Directory: <code class="bg-gray-100 px-1.5 py-0.5 rounded text-gray-800">{c.env.BASE_DIRECTORY || '/'}</code></div>
          <div>• Redirect URI: <code class="bg-gray-100 px-1.5 py-0.5 rounded text-gray-800">{c.env.REDIRECT_URI || 'Not configured'}</code></div>
        </div>
      </div>
    </Layout>
  )
})

app.get('/auth/login', adminAuthMiddleware, (c) => {
  const state = generateState()
  const authUrl = getAuthorizationUrl(c.env, state)
  return c.redirect(authUrl)
})

app.get('/auth/callback', adminAuthMiddleware, async (c) => {
  const code = c.req.query('code')
  const error = c.req.query('error')
  const errorDescription = c.req.query('error_description')

  if (error) {
    return c.text(`OAuth error: ${error} - ${errorDescription}`, 400)
  }

  if (!code) {
    return c.text('Missing authorization code', 400)
  }

  try {
    const tokens = await exchangeCodeForTokens(c.env, code)
    await saveTokens(c.env.DB, tokens)
    return c.redirect('/admin')
  } catch (err: any) {
    return c.text(`Failed to complete OAuth authorization: ${err.message}`, 500)
  }
})

// Folder Password Submit Post Endpoint
app.post('*', async (c) => {
  const path = sanitizePath(c.req.path)
  const body = await c.req.parseBody()
  const passwordInput = (body.password as string) || ''

  const passCheck = await checkFolderPassword(c.env, path)
  if (passCheck.isProtected && passCheck.password && passCheck.protectedPath) {
    if (passwordInput.trim() === passCheck.password) {
      setFolderAuth(c, passCheck.protectedPath)
      return c.redirect(path)
    }
  }

  const siteTitle = c.env.SITE_TITLE || 'CF OneDrive Index'
  const isAdmin = await isAdminAuthenticated(c)

  return c.html(
    <Layout title="Password Protected Folder" siteTitle={siteTitle} isAdmin={isAdmin}>
      <Breadcrumb currentPath={path} />
      <div class="max-w-md mx-auto my-12 bg-white p-6 rounded-lg border border-gray-200 shadow-sm text-center">
        <i class="fa-solid fa-lock text-4xl text-amber-500 mb-3"></i>
        <h2 class="text-lg font-bold text-gray-900 mb-1">Protected Directory</h2>
        <div class="bg-red-50 text-red-700 p-2.5 rounded my-3 text-xs">
          Incorrect password. Please try again.
        </div>
        <form method="post" action={path} class="space-y-4">
          <input
            type="password"
            name="password"
            required
            placeholder="Enter directory password"
            class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
          />
          <button
            type="submit"
            class="w-full bg-indigo-600 text-white font-semibold py-2 px-4 rounded-md hover:bg-indigo-700 transition-colors text-sm"
          >
            Unlock Folder
          </button>
        </form>
      </div>
    </Layout>,
    401
  )
})

// Public File & Folder Browsing catch-all
app.get('*', async (c) => {
  const path = sanitizePath(c.req.path)
  const siteTitle = c.env.SITE_TITLE || 'CF OneDrive Index'
  const isAdmin = await isAdminAuthenticated(c)

  // Check if token exists
  const token = await getValidAccessToken(c.env)
  if (!token) {
    return c.html(
      <Layout title="Setup Required" siteTitle={siteTitle} isAdmin={isAdmin}>
        <div class="max-w-md mx-auto my-12 bg-white p-8 rounded-lg border border-gray-200 shadow-sm text-center">
          <i class="fa-solid fa-cloud-slash text-5xl text-amber-500 mb-4"></i>
          <h2 class="text-xl font-bold text-gray-900 mb-2">OneDrive Authorization Required</h2>
          <p class="text-sm text-gray-600 mb-6">
            The owner has not authorized their OneDrive account yet.
          </p>
          <a
            href="/admin"
            class="inline-block bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-4 py-2 rounded-md text-sm transition-colors"
          >
            Go to Admin Setup
          </a>
        </div>
      </Layout>
    )
  }

  try {
    const item = await fetchDriveItem(c.env, path)

    if (item.folder) {
      // Check folder password protection (including parent folders)
      const passCheck = await checkFolderPassword(c.env, path)
      if (passCheck.isProtected && passCheck.protectedPath && !isFolderAuthenticated(c, passCheck.protectedPath)) {
        return c.html(
          <Layout title="Password Protected Folder" siteTitle={siteTitle} isAdmin={isAdmin}>
            <Breadcrumb currentPath={path} />
            <div class="max-w-md mx-auto my-12 bg-white p-6 rounded-lg border border-gray-200 shadow-sm text-center">
              <i class="fa-solid fa-lock text-4xl text-amber-500 mb-3"></i>
              <h2 class="text-lg font-bold text-gray-900 mb-1">Protected Directory</h2>
              <p class="text-xs text-gray-500 mb-4">This folder is password protected. Enter the password to view contents.</p>
              <form method="post" action={path} class="space-y-4">
                <input
                  type="password"
                  name="password"
                  required
                  placeholder="Enter directory password"
                  class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                />
                <button
                  type="submit"
                  class="w-full bg-indigo-600 text-white font-semibold py-2 px-4 rounded-md hover:bg-indigo-700 transition-colors text-sm"
                >
                  Unlock Folder
                </button>
              </form>
            </div>
          </Layout>
        )
      }

      // Directory listing with pagination support
      const nextLinkQuery = c.req.query('nextLink')
      const { items: children, nextLink } = await listFolderChildren(c.env, path, 200, nextLinkQuery)

      // Check if folder contains README.md or readme.md
      let readmeHtml: string | null = null
      const readmeItem = children.find(
        (child) => !child.folder && (child.name.toLowerCase() === 'readme.md')
      )

      if (readmeItem) {
        const readmePath = combinePaths(path, readmeItem.name)
        const rawContent = await fetchFileContent(c.env, readmePath)
        if (rawContent) {
          readmeHtml = await marked.parse(rawContent)
        }
      }

      // Hide README.md from list if it's rendered in footer
      const displayChildren = readmeHtml
        ? children.filter((child) => child.name.toLowerCase() !== 'readme.md')
        : children

      return c.html(
        <Layout title={path === '/' ? 'Home' : item.name} siteTitle={siteTitle} isAdmin={isAdmin}>
          <Breadcrumb currentPath={path} />
          <FileList
            items={displayChildren}
            currentPath={path}
            readmeContent={readmeHtml}
            nextLink={nextLink}
          />
        </Layout>
      )
    } else {
      // Check folder password protection for single file view
      const passCheck = await checkFolderPassword(c.env, path)
      if (passCheck.isProtected && passCheck.protectedPath && !isFolderAuthenticated(c, passCheck.protectedPath)) {
        return c.redirect(passCheck.protectedPath)
      }

      // Single file preview
      const downloadUrl = await getFileDownloadUrl(c.env, path)
      let textContent: string | undefined = undefined
      let markdownHtml: string | undefined = undefined

      const name = item.name.toLowerCase()
      const mime = item.file?.mimeType || ''
      const isMarkdown = name.endsWith('.md')
      const isText =
        mime.startsWith('text/') ||
        /\.(txt|md|js|ts|jsx|tsx|json|html|css|py|sh|go|rs|c|cpp|java|php|rb|xml|yaml|yml)$/.test(name)

      if (isText && item.size < 2 * 1024 * 1024) {
        try {
          const res = await fetch(downloadUrl)
          if (res.ok) {
            const raw = await res.text()
            if (isMarkdown) {
              markdownHtml = await marked.parse(raw)
            } else {
              textContent = raw
            }
          }
        } catch {
          // Ignore failure, fall back to default preview
        }
      }

      return c.html(
        <Layout title={item.name} siteTitle={siteTitle} isAdmin={isAdmin}>
          <Breadcrumb currentPath={path} />
          <FilePreview
            item={item}
            currentPath={path}
            downloadUrl={downloadUrl}
            textContent={textContent}
            markdownHtml={markdownHtml}
          />
        </Layout>
      )
    }
  } catch (err: any) {
    return c.html(
      <Layout title="Error" siteTitle={siteTitle} isAdmin={isAdmin}>
        <Breadcrumb currentPath={path} />
        <div class="bg-white p-8 rounded-lg border border-red-200 shadow-sm text-center max-w-lg mx-auto my-8">
          <i class="fa-solid fa-triangle-exclamation text-4xl text-red-500 mb-3"></i>
          <h2 class="text-lg font-bold text-gray-900 mb-1">Item Not Found or Error Occurred</h2>
          <p class="text-xs font-mono text-red-600 bg-red-50 p-2.5 rounded mt-3 text-left break-all">
            {err.message}
          </p>
        </div>
      </Layout>,
      404
    )
  }
})

export default app
