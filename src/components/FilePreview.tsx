import { FC } from 'hono/jsx'
import { DriveItem } from '../types/onedrive'

interface FilePreviewProps {
  item: DriveItem
  currentPath: string
  downloadUrl: string
  textContent?: string
  markdownHtml?: string
}

function formatBytes(bytes: number, decimals = 2) {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
}

export const FilePreview: FC<FilePreviewProps> = ({
  item,
  currentPath,
  downloadUrl,
  textContent,
  markdownHtml,
}) => {
  const name = item.name.toLowerCase()
  const mime = item.file?.mimeType || ''

  const isImage = mime.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|svg|bmp)$/.test(name)
  const isVideo = mime.startsWith('video/') || /\.(mp4|webm|mkv|mov|avi)$/.test(name)
  const isAudio = mime.startsWith('audio/') || /\.(mp3|wav|ogg|flac|m4a)$/.test(name)
  const isPdf = mime === 'application/pdf' || name.endsWith('.pdf')
  const isOffice = /\.(doc|docx|ppt|pptx|xls|xlsx)$/.test(name)
  const isUrl = name.endsWith('.url')
  const isMarkdown = markdownHtml !== undefined && name.endsWith('.md')
  const isCode =
    !isMarkdown &&
    /\.(js|jsx|ts|tsx|json|html|css|py|sh|go|rs|c|cpp|cs|java|php|rb|xml|yaml|yml|toml|sql|kt|swift)$/.test(name)
  const isText =
    !isMarkdown &&
    !isCode &&
    !isUrl &&
    (textContent !== undefined || mime.startsWith('text/') || /\.(txt|log|diff|vtt|srt)$/.test(name))

  const rawDownloadUrl = `/raw?path=${encodeURIComponent(currentPath)}`

  // Extract external URL if .url file
  let externalUrl = ''
  if (isUrl && textContent) {
    const match = textContent.split('\n').find((line) => line.trim().startsWith('URL='))
    if (match) {
      externalUrl = match.trim().split('=')[1] || ''
    }
  }

  // Office online viewer URL
  const officeViewerUrl = isOffice
    ? `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(
        downloadUrl
      )}`
    : ''

  return (
    <div class="space-y-6">
      {/* Prism.js for syntax highlighting */}
      <link
        rel="stylesheet"
        href="https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/themes/prism-tomorrow.min.css"
        id="prism-theme"
      />
      <script src="https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/prism.min.js"></script>
      <script src="https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/plugins/autoloader/prism-autoloader.min.js"></script>

      {/* File Info Bar */}
      <div class="bg-white rounded-lg border border-gray-200 p-4 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-xl font-bold text-gray-900 break-all">{item.name}</h1>
          <div class="text-xs text-gray-500 mt-1 flex items-center gap-3">
            <span>Size: {formatBytes(item.size)}</span>
            <span>•</span>
            <span>Modified: {new Date(item.lastModifiedDateTime).toLocaleString()}</span>
          </div>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          {/* External App Launchers for Video */}
          {isVideo && (
            <div class="flex items-center gap-1.5 flex-wrap">
              <button
                onclick={`window.open('iina://weblink?url=' + encodeURIComponent(window.location.origin + '${rawDownloadUrl}'))`}
                class="px-2.5 py-1.5 text-xs font-semibold bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 dark:text-gray-200 rounded-lg border border-gray-300 dark:border-gray-600"
                title="Open in IINA"
              >
                IINA
              </button>
              <button
                onclick={`window.open('vlc://' + window.location.origin + '${rawDownloadUrl}')`}
                class="px-2.5 py-1.5 text-xs font-semibold bg-orange-50 hover:bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300 dark:border-orange-800 rounded-lg border border-orange-200"
                title="Open in VLC"
              >
                VLC
              </button>
              <button
                onclick={`window.open('potplayer://' + window.location.origin + '${rawDownloadUrl}')`}
                class="px-2.5 py-1.5 text-xs font-semibold bg-yellow-50 hover:bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-300 dark:border-yellow-800 rounded-lg border border-yellow-200"
                title="Open in PotPlayer"
              >
                PotPlayer
              </button>
              <button
                onclick={`window.open('nplayer-http://' + window.location.host + '${rawDownloadUrl}')`}
                class="px-2.5 py-1.5 text-xs font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800 rounded-lg border border-blue-200"
                title="Open in nPlayer"
              >
                nPlayer
              </button>
            </div>
          )}

          {/* Direct Download Button */}
          <a
            href={rawDownloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-colors"
          >
            <i class="fa-solid fa-download"></i>
            <span>Download</span>
          </a>

          {/* Embed / Link Menu Toggle */}
          <button
            id="embed-menu-btn"
            class="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg shadow-sm transition-colors"
          >
            <i class="fa-solid fa-link text-indigo-500"></i>
            <span>Embed / Link</span>
          </button>
        </div>
      </div>

      {/* Embed Modal / Panel */}
      <div
        id="embed-menu-panel"
        class="hidden bg-white rounded-lg border border-gray-200 shadow-sm p-4 space-y-4 text-sm"
      >
        <h3 class="font-semibold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-2">
          <i class="fa-solid fa-share-nodes text-indigo-500"></i>
          <span>Copy Embed / Direct Links</span>
        </h3>

        <div class="space-y-3">
          <div>
            <label class="block text-xs font-semibold text-gray-600 mb-1">Direct Download Link</label>
            <div class="flex gap-2">
              <input
                type="text"
                readonly
                id="link-direct"
                class="w-full text-xs font-mono bg-gray-50 border border-gray-200 rounded px-3 py-1.5 focus:outline-none"
              />
              <button
                class="copy-btn px-3 py-1.5 text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium rounded border border-indigo-200 whitespace-nowrap"
                data-target="link-direct"
              >
                Copy
              </button>
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-gray-600 mb-1">Markdown Link / Image</label>
            <div class="flex gap-2">
              <input
                type="text"
                readonly
                id="link-markdown"
                class="w-full text-xs font-mono bg-gray-50 border border-gray-200 rounded px-3 py-1.5 focus:outline-none"
              />
              <button
                class="copy-btn px-3 py-1.5 text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium rounded border border-indigo-200 whitespace-nowrap"
                data-target="link-markdown"
              >
                Copy
              </button>
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-gray-600 mb-1">HTML Embed Code</label>
            <div class="flex gap-2">
              <input
                type="text"
                readonly
                id="link-html"
                class="w-full text-xs font-mono bg-gray-50 border border-gray-200 rounded px-3 py-1.5 focus:outline-none"
              />
              <button
                class="copy-btn px-3 py-1.5 text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium rounded border border-indigo-200 whitespace-nowrap"
                data-target="link-html"
              >
                Copy
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Preview Card */}
      <div class="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden p-4">
        {isImage && (
          <div class="flex justify-center items-center bg-gray-100 rounded p-4 min-h-[300px]">
            <img src={downloadUrl} alt={item.name} class="max-h-[70vh] max-w-full object-contain rounded shadow" />
          </div>
        )}

        {isVideo && (
          <div class="flex justify-center items-center bg-black rounded p-2">
            <video controls class="max-h-[70vh] w-full rounded" id="video-player">
              <source src={downloadUrl} type={mime || 'video/mp4'} />
              {/* Attempt to load subtitle with same filename .vtt if present */}
              <track
                kind="captions"
                label="Subtitles"
                src={`/raw?path=${encodeURIComponent(
                  currentPath.substring(0, currentPath.lastIndexOf('.')) + '.vtt'
                )}`}
                default
              />
              Your browser does not support the video tag.
            </video>
          </div>
        )}
      {isOffice && (
          <div class="w-full h-[80vh] border rounded overflow-hidden">
            <iframe
              src={officeViewerUrl}
              class="w-full h-full rounded border-0"
              title={item.name}
            ></iframe>
          </div>
        )}

        {isUrl && (
          <div class="text-center py-12 space-y-4">
            <i class="fa-solid fa-arrow-up-right-from-square text-5xl text-indigo-500"></i>
            <h3 class="text-lg font-bold text-gray-900 dark:text-gray-100">Internet Shortcut</h3>
            {externalUrl ? (
              <div>
                <p class="text-sm font-mono text-gray-600 dark:text-gray-400 mb-4">{externalUrl}</p>
                <a
                  href={externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow"
                >
                  <i class="fa-solid fa-external-link"></i>
                  <span>Open URL</span>
                </a>
              </div>
            ) : (
              <p class="text-xs text-gray-400">Could not extract target URL from file content.</p>
            )}
          </div>
        )}

        {isAudio && (
          <div class="flex flex-col items-center justify-center bg-gray-50 rounded p-8">
            <i class="fa-solid fa-music text-5xl text-pink-500 mb-4"></i>
            <audio controls class="w-full max-w-md">
              <source src={downloadUrl} type={mime || 'audio/mpeg'} />
              Your browser does not support the audio element.
            </audio>
          </div>
        )}

        {isPdf && (
          <div class="w-full h-[75vh] border rounded">
            <iframe src={downloadUrl} class="w-full h-full rounded" title={item.name}></iframe>
          </div>
        )}

        {isMarkdown && (
          <div
            class="prose max-w-none text-sm text-gray-800 leading-relaxed overflow-x-auto p-4"
            dangerouslySetInnerHTML={{ __html: markdownHtml }}
          />
        )}

        {isCode && textContent !== undefined && (
          <div class="bg-gray-950 text-gray-100 p-4 rounded overflow-x-auto text-sm font-mono leading-relaxed max-h-[70vh]">
            <pre><code class="language-auto">{textContent}</code></pre>
          </div>
        )}

        {isText && textContent !== undefined && (
          <div class="bg-gray-900 text-gray-100 p-4 rounded overflow-x-auto text-sm font-mono leading-relaxed max-h-[70vh]">
            <pre class="whitespace-pre-wrap break-words">{textContent}</pre>
          </div>
        )}

        {!isImage && !isVideo && !isAudio && !isPdf && !isOffice && !isUrl && !isMarkdown && !isCode && !isText && (
          <div class="text-center py-16 text-gray-500">
            <i class="fa-solid fa-file-arrow-down text-5xl text-gray-300 mb-4"></i>
            <p class="text-base font-medium">No inline preview available for this file type.</p>
            <p class="text-xs text-gray-400 mt-1">Click the download button above to access the file.</p>
          </div>
        )}
      </div>

      {/* Script for Embed Menu toggle & copying */}
      <script
        dangerouslySetInnerHTML={{
          __html: `
            (function() {
              const btn = document.getElementById('embed-menu-btn');
              const panel = document.getElementById('embed-menu-panel');

              if (btn && panel) {
                btn.addEventListener('click', () => {
                  panel.classList.toggle('hidden');
                });
              }

              // Set current origin links
              const origin = window.location.origin;
              const rawUrl = origin + ${JSON.stringify(rawDownloadUrl)};
              const fileName = ${JSON.stringify(item.name)};
              const isImg = ${JSON.stringify(isImage)};

              const inputDirect = document.getElementById('link-direct');
              const inputMarkdown = document.getElementById('link-markdown');
              const inputHtml = document.getElementById('link-html');

              if (inputDirect) inputDirect.value = rawUrl;
              if (inputMarkdown) inputMarkdown.value = isImg ? '![' + fileName + '](' + rawUrl + ')' : '[' + fileName + '](' + rawUrl + ')';
              if (inputHtml) inputHtml.value = isImg ? '<img src="' + rawUrl + '" alt="' + fileName + '"/>' : '<a href="' + rawUrl + '">' + fileName + '</a>';

              document.querySelectorAll('.copy-btn').forEach(copyBtn => {
                copyBtn.addEventListener('click', (e) => {
                  const targetId = e.currentTarget.getAttribute('data-target');
                  const input = document.getElementById(targetId);
                  if (input) {
                    input.select();
                    navigator.clipboard.writeText(input.value).then(() => {
                      const origText = e.currentTarget.textContent;
                      e.currentTarget.textContent = 'Copied!';
                      e.currentTarget.classList.add('bg-emerald-600', 'text-white');
                      setTimeout(() => {
                        e.currentTarget.textContent = origText;
                        e.currentTarget.classList.remove('bg-emerald-600', 'text-white');
                      }, 1500);
                    });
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
