import { FC } from 'hono/jsx'

interface LayoutProps {
  title: string
  siteTitle?: string
  children: any
  isAdmin?: boolean
}

export const Layout: FC<LayoutProps> = ({ title, siteTitle = 'CF OneDrive Index', children, isAdmin }) => {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{`${title} - ${siteTitle}`}</title>
        <script src="https://cdn.tailwindcss.com?plugins=typography"></script>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              tailwind.config = {
                darkMode: 'class',
              }
            `,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                const theme = localStorage.getItem('cf_onedrive_theme');
                if (theme === 'dark' || (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                  document.documentElement.classList.add('dark');
                } else {
                  document.documentElement.classList.remove('dark');
                }
              })();
            `,
          }}
        />
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css"
        />
      </head>
      <body class="bg-gray-50 text-gray-900 dark:bg-gray-900 dark:text-gray-100 min-h-screen flex flex-col font-sans transition-colors">
        {/* Navigation Bar */}
        <header class="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-30 shadow-sm">
          <div class="max-w-6xl mx-auto px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div class="flex items-center justify-between w-full sm:w-auto">
              <a href="/" class="flex items-center gap-2 font-bold text-lg text-indigo-600 hover:text-indigo-700">
                <i class="fa-solid fa-cloud"></i>
                <span>{siteTitle}</span>
              </a>
              <div class="sm:hidden flex items-center gap-2 text-sm font-medium">
                {isAdmin ? (
                  <a href="/admin" class="text-xs bg-indigo-100 text-indigo-800 px-2 py-1 rounded font-semibold">
                    Admin
                  </a>
                ) : (
                  <a href="/admin" class="text-gray-500 hover:text-gray-800 text-xs">
                    <i class="fa-solid fa-gear"></i> Setup
                  </a>
                )}
              </div>
            </div>

            {/* Global Search Bar */}
            <div class="relative w-full sm:w-80">
              <div class="relative">
                <input
                  type="text"
                  id="global-search-input"
                  placeholder="Search files in OneDrive..."
                  class="w-full bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100 text-xs rounded-full pl-9 pr-4 py-2 border border-transparent focus:bg-white dark:focus:bg-gray-800 focus:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                />
                <i class="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-xs text-gray-400"></i>
              </div>

              {/* Search Results Dropdown / Modal */}
              <div
                id="search-results-modal"
                class="hidden absolute top-full left-0 right-0 mt-2 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xl overflow-hidden z-50 max-h-96 overflow-y-auto"
              >
                <div id="search-results-content" class="p-2 text-xs divide-y divide-gray-100 dark:divide-gray-700"></div>
              </div>
            </div>

            {/* Dark Mode Toggle & Admin Controls */}
            <div class="flex items-center gap-3 text-sm font-medium">
              <button
                id="theme-toggle-btn"
                title="Toggle Dark Mode"
                class="p-2 text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                <i class="fa-solid fa-moon dark:hidden"></i>
                <i class="fa-solid fa-sun hidden dark:inline"></i>
              </button>

              <div class="hidden sm:flex items-center gap-4">
                {isAdmin ? (
                  <div class="flex items-center gap-3">
                    <span class="bg-indigo-100 text-indigo-800 text-xs px-2.5 py-1 rounded-full font-semibold">
                      Admin
                    </span>
                    <a href="/admin" class="text-gray-600 dark:text-gray-300 hover:text-indigo-600">
                      Dashboard
                    </a>
                    <a href="/admin/logout" class="text-red-600 hover:text-red-700">
                      Logout
                    </a>
                  </div>
                ) : (
                  <a href="/admin" class="text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200">
                    <i class="fa-solid fa-gear"></i> Setup / Admin
                  </a>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Main Content Container */}
        <main class="flex-grow max-w-6xl w-full mx-auto px-4 py-6">
          {children}
        </main>

        {/* Footer */}
        <footer class="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 mt-auto py-4 text-center text-xs text-gray-500 dark:text-gray-400">
          <div class="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
            <div>
              Powered by <span class="font-semibold text-gray-700">CF OneDrive Index</span> on Cloudflare Workers & D1
            </div>
            <div>
              Inspired by{' '}
              <a
                href="https://github.com/spencerwooo/onedrive-vercel-index"
                target="_blank"
                rel="noopener noreferrer"
                class="text-indigo-600 hover:underline"
              >
                onedrive-vercel-index
              </a>
            </div>
          </div>
        </footer>

        {/* Global Search Script & Theme Switcher */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                const themeBtn = document.getElementById('theme-toggle-btn');
                if (themeBtn) {
                  themeBtn.addEventListener('click', () => {
                    const isDark = document.documentElement.classList.toggle('dark');
                    localStorage.setItem('cf_onedrive_theme', isDark ? 'dark' : 'light');
                  });
                }

                const searchInput = document.getElementById('global-search-input');
                const searchModal = document.getElementById('search-results-modal');
                const searchContent = document.getElementById('search-results-content');
                let debounceTimer = null;

                if (!searchInput || !searchModal || !searchContent) return;

                searchInput.addEventListener('input', (e) => {
                  const q = e.target.value.trim();
                  clearTimeout(debounceTimer);

                  if (q.length < 2) {
                    searchModal.classList.add('hidden');
                    return;
                  }

                  debounceTimer = setTimeout(async () => {
                    searchContent.innerHTML = '<div class="p-4 text-center text-gray-400"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Searching...</div>';
                    searchModal.classList.remove('hidden');

                    try {
                      const res = await fetch('/api/search?q=' + encodeURIComponent(q));
                      if (!res.ok) throw new Error('Search request failed');
                      const data = await res.json();
                      const items = data.items || [];

                      if (items.length === 0) {
                        searchContent.innerHTML = '<div class="p-4 text-center text-gray-400">No matching files found</div>';
                        return;
                      }

                      searchContent.innerHTML = items.map(item => {
                        const isFolder = !!item.folder;
                        const icon = isFolder ? 'fa-folder text-amber-500' : 'fa-file text-indigo-500';
                        const url = item.path || '/';
                        return '<a href="' + url + '" class="flex items-center gap-2 p-2.5 hover:bg-indigo-50 rounded transition-colors group">' +
                          '<i class="fa-solid ' + icon + ' text-sm"></i>' +
                          '<div class="flex-grow truncate">' +
                            '<div class="font-medium text-gray-800 group-hover:text-indigo-600 truncate">' + item.name + '</div>' +
                          '</div>' +
                        '</a>';
                      }).join('');
                    } catch (err) {
                      searchContent.innerHTML = '<div class="p-4 text-center text-red-500">Search error: ' + err.message + '</div>';
                    }
                  }, 300);
                });

                document.addEventListener('click', (e) => {
                  if (!searchInput.contains(e.target) && !searchModal.contains(e.target)) {
                    searchModal.classList.add('hidden');
                  }
                });
              })();
            `,
          }}
        />
      </body>
    </html>
  )
}
