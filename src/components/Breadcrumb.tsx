import { FC } from 'hono/jsx'

interface BreadcrumbSegment {
  name: string
  path: string
}

interface BreadcrumbProps {
  currentPath: string
}

export const Breadcrumb: FC<BreadcrumbProps> = ({ currentPath }) => {
  const segments: BreadcrumbSegment[] = [{ name: 'Home', path: '/' }]

  if (currentPath && currentPath !== '/') {
    const parts = currentPath.split('/').filter(Boolean)
    let accum = ''
    for (const part of parts) {
      accum += `/${part}`
      segments.push({
        name: decodeURIComponent(part),
        path: accum,
      })
    }
  }

  return (
    <nav class="flex items-center gap-2 text-sm text-gray-600 mb-6 bg-white p-3.5 rounded-lg border border-gray-200 shadow-sm overflow-x-auto">
      <i class="fa-regular fa-folder-open text-indigo-500"></i>
      {segments.map((seg, idx) => {
        const isLast = idx === segments.length - 1
        return (
          <div key={seg.path} class="flex items-center gap-2 whitespace-nowrap">
            {idx > 0 && <span class="text-gray-400">/</span>}
            {isLast ? (
              <span class="font-semibold text-gray-900">{seg.name}</span>
            ) : (
              <a href={seg.path} class="text-indigo-600 hover:text-indigo-800 hover:underline">
                {seg.name}
              </a>
            )}
          </div>
        )
      })}
    </nav>
  )
}
