import { Bindings } from '../types'
import { DriveItem, DriveItemListResponse } from '../types/onedrive'
import { getValidAccessToken } from './auth'

const GRAPH_BASE_URL = 'https://graph.microsoft.com/v1.0/me/drive'

export function sanitizePath(rawPath: string): string {
  // Normalize and sanitize path
  let path = rawPath.trim()
  if (!path.startsWith('/')) {
    path = '/' + path
  }
  // Remove trailing slash if not root
  if (path.length > 1 && path.endsWith('/')) {
    path = path.slice(0, -1)
  }
  return path
}

export function combinePaths(basePath: string, subPath: string): string {
  const cleanBase = sanitizePath(basePath)
  const cleanSub = sanitizePath(subPath)

  if (cleanBase === '/' && cleanSub === '/') return '/'
  if (cleanBase === '/') return cleanSub
  if (cleanSub === '/') return cleanBase

  return `${cleanBase}${cleanSub}`
}

export async function fetchDriveItem(env: Bindings, relativePath: string): Promise<DriveItem> {
  const token = await getValidAccessToken(env)
  if (!token) {
    throw new Error('OneDrive authentication required')
  }

  const baseDir = env.BASE_DIRECTORY || '/'
  const fullPath = combinePaths(baseDir, relativePath)

  let endpoint: string
  if (fullPath === '/') {
    endpoint = `${GRAPH_BASE_URL}/root`
  } else {
    const encodedPath = encodeGraphPath(fullPath)
    endpoint = `${GRAPH_BASE_URL}/root:/${encodedPath}`
  }

  const res = await fetch(endpoint, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  })

  if (!res.ok) {
    const errorText = await res.text()
    throw new Error(`Graph API error (${res.status}): ${errorText}`)
  }

  return (await res.json()) as DriveItem
}

export function encodeGraphPath(pathStr: string): string {
  const clean = sanitizePath(pathStr)
  if (clean === '/') return ''
  return clean
    .substring(1)
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/')
}

export async function searchDriveItems(env: Bindings, query: string): Promise<DriveItem[]> {
  const token = await getValidAccessToken(env)
  if (!token) {
    throw new Error('OneDrive authentication required')
  }

  const baseDir = env.BASE_DIRECTORY || '/'
  let endpoint: string
  if (baseDir === '/') {
    endpoint = `${GRAPH_BASE_URL}/root/search(q='${encodeURIComponent(query)}')`
  } else {
    const encodedPath = encodeGraphPath(baseDir)
    endpoint = `${GRAPH_BASE_URL}/root:/${encodedPath}:/search(q='${encodeURIComponent(query)}')`
  }

  const res = await fetch(endpoint, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  })

  if (!res.ok) {
    const errorText = await res.text()
    throw new Error(`Graph API search error (${res.status}): ${errorText}`)
  }

  const data = (await res.json()) as DriveItemListResponse
  const items = data.value || []
  // Filter out any .password files
  return items.filter((item) => item.name.toLowerCase() !== '.password')
}

export async function fetchFileContent(env: Bindings, relativePath: string): Promise<string | null> {
  try {
    const downloadUrl = await getFileDownloadUrl(env, relativePath)
    const res = await fetch(downloadUrl)
    if (res.ok) {
      return await res.text()
    }
  } catch {
    // Return null if fetching fails
  }
  return null
}

export async function checkFolderPassword(
  env: Bindings,
  relativePath: string
): Promise<{ isProtected: boolean; protectedPath?: string; password?: string }> {
  const cleanPath = sanitizePath(relativePath)
  const segments = cleanPath.split('/').filter(Boolean)

  // Build ancestor paths from root down to current directory
  const pathsToCheck: string[] = ['/']
  let currentAccum = ''
  for (const seg of segments) {
    currentAccum += '/' + seg
    pathsToCheck.push(currentAccum)
  }

  // Check each path for .password file
  for (const dirPath of pathsToCheck) {
    try {
      const passwordPath = combinePaths(dirPath, '.password')
      const content = await fetchFileContent(env, passwordPath)
      if (content !== null) {
        return { isProtected: true, protectedPath: dirPath, password: content.trim() }
      }
    } catch {
      // Continue checking
    }
  }

  return { isProtected: false }
}

export async function listFolderChildren(
  env: Bindings,
  relativePath: string,
  pageSize = 200,
  nextLinkUrl?: string
): Promise<{ items: DriveItem[]; nextLink?: string }> {
  const token = await getValidAccessToken(env)
  if (!token) {
    throw new Error('OneDrive authentication required')
  }

  const baseDir = env.BASE_DIRECTORY || '/'
  const fullPath = combinePaths(baseDir, relativePath)

  let endpoint: string
  if (nextLinkUrl) {
    if (!nextLinkUrl.startsWith('https://graph.microsoft.com/')) {
      throw new Error('Invalid pagination URL')
    }
    endpoint = nextLinkUrl
  } else if (fullPath === '/') {
    endpoint = `${GRAPH_BASE_URL}/root/children?$top=${pageSize}&$select=id,name,size,lastModifiedDateTime,file,folder,@microsoft.graph.downloadUrl`
  } else {
    const encodedPath = encodeGraphPath(fullPath)
    endpoint = `${GRAPH_BASE_URL}/root:/${encodedPath}:/children?$top=${pageSize}&$select=id,name,size,lastModifiedDateTime,file,folder,@microsoft.graph.downloadUrl`
  }

  const res = await fetch(endpoint, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  })

  if (!res.ok) {
    const errorText = await res.text()
    throw new Error(`Graph API error (${res.status}): ${errorText}`)
  }

  const data = (await res.json()) as DriveItemListResponse

  // Filter out .password files from folder listing
  const items = (data.value || []).filter((item) => item.name.toLowerCase() !== '.password')

  // Sort items: folders first, then files alphabetically
  const sortedItems = items.sort((a, b) => {
    const aIsFolder = !!a.folder
    const bIsFolder = !!b.folder
    if (aIsFolder && !bIsFolder) return -1
    if (!aIsFolder && bIsFolder) return 1
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
  })

  return {
    items: sortedItems,
    nextLink: data['@odata.nextLink'],
  }
}

export async function getFileDownloadUrl(env: Bindings, relativePath: string): Promise<string> {
  const item = await fetchDriveItem(env, relativePath)
  if (item.folder) {
    throw new Error('Requested item is a directory, not a file.')
  }
  if (!item['@microsoft.graph.downloadUrl']) {
    throw new Error('Download URL not available for this item.')
  }
  return item['@microsoft.graph.downloadUrl']
}
