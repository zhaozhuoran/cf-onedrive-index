import { FC } from 'hono/jsx'
import { DriveItem } from '../types/onedrive'

interface FileListProps {
  items: DriveItem[]
  currentPath: string
  readmeContent?: string | null
  nextLink?: string
}

function formatBytes(bytes: number, decimals = 2) {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
}

function formatDate(dateStr: string) {
  if (!dateStr) return '-'
  try {
    const d = new Date(dateStr)
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return dateStr
  }
}

function getItemIcon(item: DriveItem) {
  if (item.folder) {
    return { icon: 'fa-folder', color: 'text-amber-500' }
  }

  const name = item.name.toLowerCase()
  const mime = item.file?.mimeType || ''

  if (mime.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|svg|bmp)$/.test(name)) {
    return { icon: 'fa-file-image', color: 'text-emerald-500' }
  }
  if (mime.startsWith('video/') || /\.(mp4|webm|mkv|mov|avi)$/.test(name)) {
    return { icon: 'fa-file-video', color: 'text-purple-500' }
  }
  if (mime.startsWith('audio/') || /\.(mp3|wav|ogg|flac|m4a)$/.test(name)) {
    return { icon: 'fa-file-audio', color: 'text-pink-500' }
  }
  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    return { icon: 'fa-file-pdf', color: 'text-red-500' }
  }
  if (/\.(zip|tar|gz|7z|rar)$/.test(name)) {
    return { icon: 'fa-file-zipper', color: 'text-yellow-600' }
  }
  if (/\.(txt|md|js|ts|jsx|tsx|json|html|css|py|sh|go|rs|c|cpp|java|php|rb|xml|yaml|yml)$/.test(name)) {
    return { icon: 'fa-file-code', color: 'text-indigo-500' }
  }

  return { icon: 'fa-file', color: 'text-gray-400' }
}

export const FileList: FC<FileListProps> = ({ items, currentPath, readmeContent, nextLink }) => {
  return (
    <div class="space-y-6" id="file-list-root">
      {/* Top Toolbar (Layout Toggle, Multi-select action bar) */}
      <div class="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-3 shadow-sm flex flex-wrap items-center justify-between gap-3 text-sm">
        <div class="flex items-center gap-2">
          <label class="inline-flex items-center gap-2 cursor-pointer text-gray-700 dark:text-gray-300 font-medium text-xs select-none">
            <input type="checkbox" id="select-all-checkbox" class="rounded border-gray-300 dark:border-gray-600 text-indigo-600 focus:ring-indigo-500 dark:bg-gray-700" />
            <span>Select All</span>
          </label>
          <span class="text-gray-300 dark:text-gray-600">|</span>
          <span id="selected-count" class="text-xs text-gray-500 dark:text-gray-400 font-medium">0 selected</span>
        </div>

        <div class="flex items-center gap-2">
          {/* Multi-download button */}
          <button
            id="batch-download-btn"
            disabled
            class="hidden items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded transition-colors"
          >
            <i class="fa-solid fa-cloud-arrow-down"></i>
            <span>Download Selected</span>
          </button>

          {/* View Mode Toggle */}
          <div class="flex items-center border border-gray-200 dark:border-gray-700 rounded overflow-hidden bg-gray-50 dark:bg-gray-900 p-0.5">
            <button
              id="view-list-btn"
              title="List View"
              class="px-2.5 py-1 text-xs font-medium rounded text-indigo-600 dark:text-indigo-400 bg-white dark:bg-gray-800 shadow-sm"
            >
              <i class="fa-solid fa-list"></i>
            </button>
            <button
              id="view-grid-btn"
              title="Grid View"
              class="px-2.5 py-1 text-xs font-medium rounded text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
            >
              <i class="fa-solid fa-border-all"></i>
            </button>
          </div>
        </div>
      </div>

      {!items || items.length === 0 ? (
        <div class="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-12 text-center text-gray-500 dark:text-gray-400 shadow-sm">
          <i class="fa-regular fa-folder-open text-4xl mb-3 text-gray-300 dark:text-gray-600"></i>
          <p class="text-base font-medium">This folder is empty.</p>
        </div>
      ) : (
        <>
          {/* List View Container */}
          <div id="file-container-list" class="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
            <div class="overflow-x-auto">
              <table class="w-full text-left text-sm border-collapse">
                <thead>
                  <tr class="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 uppercase text-xs tracking-wider">
                    <th class="py-3 px-4 font-semibold w-8"></th>
                    <th class="py-3 px-4 font-semibold">Name</th>
                    <th class="py-3 px-4 font-semibold w-32 hidden sm:table-cell">Size</th>
                    <th class="py-3 px-4 font-semibold w-48 hidden md:table-cell">Last Modified</th>
                    <th class="py-3 px-4 font-semibold w-24 text-right">Action</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-gray-100 dark:divide-gray-700">
                  {items.map((item) => {
                    const iconInfo = getItemIcon(item)
                    const isFolder = !!item.folder
                    const subPath = currentPath === '/' ? `/${item.name}` : `${currentPath}/${item.name}`
                    const encodedSubPath = subPath
                      .split('/')
                      .map((segment) => encodeURIComponent(segment))
                      .join('/')

                    const rawDownloadHref = `/raw?path=${encodeURIComponent(subPath)}`

                    return (
                      <tr key={item.id} class="hover:bg-indigo-50/50 dark:hover:bg-gray-700/50 transition-colors file-item-row">
                        <td class="py-3 px-4">
                          {!isFolder && (
                            <input
                              type="checkbox"
                              class="item-checkbox rounded border-gray-300 dark:border-gray-600 text-indigo-600 focus:ring-indigo-500 cursor-pointer dark:bg-gray-700"
                              data-raw-url={rawDownloadHref}
                              data-name={item.name}
                            />
                          )}
                        </td>
                        <td class="py-3 px-4">
                          <a href={encodedSubPath} class="flex items-center gap-3 font-medium text-gray-800 dark:text-gray-200 hover:text-indigo-600 dark:hover:text-indigo-400 group">
                            <i class={`fa-solid ${iconInfo.icon} ${iconInfo.color} text-lg transition-transform group-hover:scale-110`}></i>
                            <span class="truncate max-w-xs sm:max-w-md">{item.name}</span>
                          </a>
                        </td>
                        <td class="py-3 px-4 text-gray-500 dark:text-gray-400 hidden sm:table-cell whitespace-nowrap">
                          {isFolder ? `${item.folder?.childCount || 0} items` : formatBytes(item.size)}
                        </td>
                        <td class="py-3 px-4 text-gray-500 dark:text-gray-400 hidden md:table-cell whitespace-nowrap">
                          {formatDate(item.lastModifiedDateTime)}
                        </td>
                        <td class="py-3 px-4 text-right whitespace-nowrap">
                          {!isFolder && (
                            <a
                              href={rawDownloadHref}
                              title="Direct Download"
                              target="_blank"
                              rel="noopener noreferrer"
                              class="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900 rounded border border-indigo-200 dark:border-indigo-800 transition-colors"
                            >
                              <i class="fa-solid fa-download"></i>
                              <span class="hidden sm:inline">Download</span>
                            </a>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Grid View Container */}
          <div id="file-container-grid" class="hidden grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {items.map((item) => {
              const iconInfo = getItemIcon(item)
              const isFolder = !!item.folder
              const subPath = currentPath === '/' ? `/${item.name}` : `${currentPath}/${item.name}`
              const encodedSubPath = subPath
                .split('/')
                .map((segment) => encodeURIComponent(segment))
                .join('/')

              const rawDownloadHref = `/raw?path=${encodeURIComponent(subPath)}`

              return (
                <div key={item.id} class="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4 shadow-sm hover:shadow transition-shadow flex flex-col justify-between relative group">
                  <div class="flex items-start justify-between gap-2 mb-2">
                    {!isFolder ? (
                      <input
                        type="checkbox"
                        class="item-checkbox rounded border-gray-300 dark:border-gray-600 text-indigo-600 focus:ring-indigo-500 cursor-pointer dark:bg-gray-700"
                        data-raw-url={rawDownloadHref}
                        data-name={item.name}
                      />
                    ) : <div />}
                    {!isFolder && (
                      <a
                        href={rawDownloadHref}
                        title="Direct Download"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="text-gray-400 hover:text-indigo-600 p-1"
                      >
                        <i class="fa-solid fa-download text-sm"></i>
                      </a>
                    )}
                  </div>
                  <a href={encodedSubPath} class="flex flex-col items-center text-center my-2 group">
                    <i class={`fa-solid ${iconInfo.icon} ${iconInfo.color} text-4xl mb-3 transition-transform group-hover:scale-110`}></i>
                    <span class="text-xs font-medium text-gray-800 dark:text-gray-200 line-clamp-2 break-all group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                      {item.name}
                    </span>
                  </a>
                  <div class="text-[11px] text-gray-400 text-center mt-2 border-t border-gray-100 dark:border-gray-700 pt-2">
                    {isFolder ? `${item.folder?.childCount || 0} items` : formatBytes(item.size)}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* Pagination "Load More" Button */}
      {nextLink && (
        <div class="text-center my-6">
          <a
            href={`${currentPath === '/' ? '' : currentPath}?nextLink=${encodeURIComponent(nextLink)}`}
            class="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900 border border-indigo-200 dark:border-indigo-800 rounded-lg shadow-sm transition-colors"
          >
            <i class="fa-solid fa-angles-down"></i>
            <span>Load Next Page (More Items)</span>
          </a>
        </div>
      )}

      {/* Folder README Section */}
      {readmeContent && (
        <div class="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden p-6 mt-8">
          <div class="flex items-center gap-2 border-b border-gray-100 dark:border-gray-700 pb-3 mb-4 text-gray-700 dark:text-gray-300 font-semibold text-sm">
            <i class="fa-solid fa-book-open text-indigo-500"></i>
            <span>README.md</span>
          </div>
          <div
            class="prose dark:prose-invert max-w-none text-sm text-gray-800 dark:text-gray-200 leading-relaxed overflow-x-auto"
            dangerouslySetInnerHTML={{ __html: readmeContent }}
          />
        </div>
      )}

      {/* Client-side JavaScript for view toggle & multi-download */}
      <script
        dangerouslySetInnerHTML={{
          __html: `
            (function() {
              const listBtn = document.getElementById('view-list-btn');
              const gridBtn = document.getElementById('view-grid-btn');
              const listContainer = document.getElementById('file-container-list');
              const gridContainer = document.getElementById('file-container-grid');

              function setView(mode) {
                if (mode === 'grid') {
                  listContainer?.classList.add('hidden');
                  gridContainer?.classList.remove('hidden');
                  gridContainer?.classList.add('grid');
                  gridBtn?.classList.add('text-indigo-600', 'bg-white', 'shadow-sm');
                  gridBtn?.classList.remove('text-gray-500');
                  listBtn?.classList.remove('text-indigo-600', 'bg-white', 'shadow-sm');
                  listBtn?.classList.add('text-gray-500');
                } else {
                  gridContainer?.classList.add('hidden');
                  gridContainer?.classList.remove('grid');
                  listContainer?.classList.remove('hidden');
                  listBtn?.classList.add('text-indigo-600', 'bg-white', 'shadow-sm');
                  listBtn?.classList.remove('text-gray-500');
                  gridBtn?.classList.remove('text-indigo-600', 'bg-white', 'shadow-sm');
                  gridBtn?.classList.add('text-gray-500');
                }
                localStorage.setItem('cf_onedrive_view_mode', mode);
              }

              const savedView = localStorage.getItem('cf_onedrive_view_mode') || 'list';
              setView(savedView);

              listBtn?.addEventListener('click', () => setView('list'));
              gridBtn?.addEventListener('click', () => setView('grid'));

              // Selection & Multi-download logic
              const selectAllCb = document.getElementById('select-all-checkbox');
              const checkboxes = Array.from(document.querySelectorAll('.item-checkbox'));
              const selectedCount = document.getElementById('selected-count');
              const batchBtn = document.getElementById('batch-download-btn');

              function updateSelectionState() {
                const checked = checkboxes.filter(cb => cb.checked);
                const count = checked.length;
                if (selectedCount) selectedCount.textContent = count + ' selected';
                if (batchBtn) {
                  if (count > 0) {
                    batchBtn.classList.remove('hidden');
                    batchBtn.classList.add('inline-flex');
                    batchBtn.removeAttribute('disabled');
                  } else {
                    batchBtn.classList.add('hidden');
                    batchBtn.classList.remove('inline-flex');
                    batchBtn.setAttribute('disabled', 'true');
                  }
                }
                if (selectAllCb) {
                  selectAllCb.checked = checkboxes.length > 0 && checked.length === checkboxes.length;
                }
              }

              selectAllCb?.addEventListener('change', (e) => {
                checkboxes.forEach(cb => cb.checked = e.target.checked);
                updateSelectionState();
              });

              checkboxes.forEach(cb => {
                cb.addEventListener('change', updateSelectionState);
              });

              batchBtn?.addEventListener('click', () => {
                const selected = checkboxes.filter(cb => cb.checked);
                if (selected.length === 0) return;

                selected.forEach((cb, idx) => {
                  const url = cb.getAttribute('data-raw-url');
                  if (url) {
                    setTimeout(() => {
                      const a = document.createElement('a');
                      a.href = url;
                      a.target = '_blank';
                      a.download = cb.getAttribute('data-name') || '';
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                    }, idx * 400);
                  }
                });
              });
            })();
          `,
        }}
      />
    </div>
  )
}
