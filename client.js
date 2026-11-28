window.__ModuleLoader__.load({
  id: '@local/project-overview',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    const PANEL_ID = 'project-overview'
    const TREE_API = '/api/project-overview/tree'
    const REVEAL_API = '/api/project-overview/reveal'
    const THUMB_API = '/api/project-overview/thumb'
    const TODO_API = '/api/project-overview/todos'
    const SEARCH_LIMIT = 400
    const PAGE_STEP = 200
    const RECENT_COUNT = 8
    const MINI_LIST_MAX = 60
    const PRIORITY_LABEL = { high: '高', mid: '中', low: '低' }
    const PRIORITY_RANK = { high: 0, mid: 1, low: 2 }

    const KIND_ORDER = ['doc', 'image', 'pdf', 'sheet', 'slide', 'code', 'media', 'archive', 'other']

    const KIND_LABEL = {
      doc: '文档',
      image: '图片',
      pdf: 'PDF',
      sheet: '表格',
      slide: '幻灯片',
      code: '代码',
      media: '音视频',
      archive: '压缩包',
      other: '其他',
    }

    const KIND_COLOR = {
      doc: 'var(--po-k-doc)',
      image: 'var(--po-k-image)',
      pdf: 'var(--po-k-pdf)',
      sheet: 'var(--po-k-sheet)',
      slide: 'var(--po-k-slide)',
      code: 'var(--po-k-code)',
      media: 'var(--po-k-media)',
      archive: 'var(--po-k-archive)',
      other: 'var(--po-k-other)',
    }

    const THEMES = [
      { id: 'mist', label: '雾蓝' },
      { id: 'clay', label: '暖陶' },
      { id: 'ink', label: '墨青' },
      { id: 'mono', label: '极简' },
    ]
    const THEME_KEY = 'po-theme'

    function readTheme() {
      try {
        const saved = localStorage.getItem(THEME_KEY)
        return THEMES.some((item) => item.id === saved) ? saved : 'mist'
      } catch (error) {
        return 'mist'
      }
    }

    const DOC_EXTS = new Set(['md', 'markdown', 'txt', 'docx', 'doc', 'rtf'])
    const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'avif', 'ico', 'svg'])
    const SHEET_EXTS = new Set(['xlsx', 'xls', 'csv', 'xlsm', 'ods', 'tsv'])
    const SLIDE_EXTS = new Set(['pptx', 'ppt', 'key', 'odp'])
    const CODE_EXTS = new Set([
      'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'py', 'r', 'm', 'ipynb', 'json', 'yml', 'yaml',
      'toml', 'ini', 'html', 'css', 'scss', 'sh', 'ps1', 'bat', 'sql', 'java', 'c', 'cc', 'cpp',
      'h', 'hpp', 'go', 'rs', 'lua', 'tex', 'bib',
    ])
    const MEDIA_EXTS = new Set(['mp4', 'mov', 'avi', 'mkv', 'webm', 'mp3', 'wav', 'm4a', 'flac', 'ogg', 'aac'])
    const ARCHIVE_EXTS = new Set(['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'tgz'])
    const THUMBABLE = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'avif', 'ico'])

    const NOISE_EXT = new Set(['db', 'sqlite', 'sqlite3', 'log', 'tmp', 'bak', 'pid', 'lock', 'pyc', 'map'])
    const NOISE_SEGMENT = /^(node_modules|__pycache__|site-packages|dist|build|cache|code cache|gpucache)$/i

    /** 缓存、数据库、`_tools`/`_data` 之类的工具产物不该出现在「最近改动」里。 */
    function isNoiseFile(rel, ext) {
      if (NOISE_EXT.has((ext || '').toLowerCase())) return true
      for (const part of String(rel || '').split('/')) {
        if (part.startsWith('_') || part.startsWith('.')) return true
        if (NOISE_SEGMENT.test(part)) return true
      }
      return false
    }

    function kindOf(ext) {
      const value = (ext || '').toLowerCase()
      if (DOC_EXTS.has(value)) return 'doc'
      if (IMAGE_EXTS.has(value)) return 'image'
      if (value === 'pdf') return 'pdf'
      if (SHEET_EXTS.has(value)) return 'sheet'
      if (SLIDE_EXTS.has(value)) return 'slide'
      if (CODE_EXTS.has(value)) return 'code'
      if (MEDIA_EXTS.has(value)) return 'media'
      if (ARCHIVE_EXTS.has(value)) return 'archive'
      return 'other'
    }

    // ── 样式 ────────────────────────────────────────────────────────────────
    const CSS = `
.po-root {
  --po-radius: 16px;
  --po-bg: #f5f7fb;
  --po-surface: #ffffff;
  --po-surface-2: #f2f5fa;
  --po-surface-3: #e8eef7;
  --po-line: #e3e9f2;
  --po-line-strong: #cdd8e8;
  --po-fg: #17202c;
  --po-fg-dim: #6b7a8c;
  --po-accent: #3a6df0;
  --po-k-doc: #3a6df0;
  --po-k-image: #2f9e6b;
  --po-k-pdf: #d1534e;
  --po-k-sheet: #d39226;
  --po-k-slide: #8468e0;
  --po-k-code: #5a6b80;
  --po-k-media: #bd5b93;
  --po-k-archive: #8b95a5;
  --po-k-other: #b4bdc9;
  --po-glass: color-mix(in srgb, var(--po-surface) 74%, transparent);
  --po-glass-2: color-mix(in srgb, var(--po-surface-2) 62%, transparent);
  --po-glass-line: color-mix(in srgb, var(--po-line) 72%, transparent);
  --po-glass-hi: color-mix(in srgb, white 20%, transparent);
  --po-shadow: 0 16px 36px -24px rgba(0, 0, 0, .55), 0 2px 8px -4px rgba(0, 0, 0, .28);
  --po-shadow-hover: 0 22px 48px -24px color-mix(in srgb, var(--po-accent) 40%, rgba(0, 0, 0, .55)), 0 4px 12px -5px rgba(0, 0, 0, .32);
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background:
    radial-gradient(1150px 620px at 6% -20%, color-mix(in srgb, var(--po-accent) 16%, transparent), transparent 62%),
    radial-gradient(900px 540px at 98% -8%, color-mix(in srgb, var(--po-accent) 9%, transparent), transparent 60%),
    radial-gradient(860px 520px at 52% 122%, color-mix(in srgb, var(--po-k-image) 8%, transparent), transparent 64%),
    linear-gradient(
      158deg,
      color-mix(in srgb, var(--po-bg) 94%, var(--po-accent)) 0%,
      color-mix(in srgb, var(--po-bg) 97%, var(--po-accent)) 46%,
      color-mix(in srgb, var(--po-bg) 95%, var(--po-accent)) 100%
    );
  color: var(--po-fg);
  font-size: 13px;
  line-height: 1.5;
}
.po-header {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 15px 20px 13px;
  border-bottom: 1px solid var(--po-glass-line);
  background: color-mix(in srgb, var(--po-surface) 52%, transparent);
  backdrop-filter: blur(16px) saturate(150%);
  -webkit-backdrop-filter: blur(16px) saturate(150%);
  flex: none;
}
.po-root::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 2px;
  background: linear-gradient(90deg, var(--po-accent), transparent 72%);
  opacity: .8;
  pointer-events: none;
  z-index: 1;
}
.po-headtext { flex: 1; min-width: 0; }
.po-title { font-size: 15px; font-weight: 600; letter-spacing: .2px; }
.po-sub {
  margin-top: 3px;
  font-size: 11.5px;
  color: var(--po-fg-dim);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.po-actions { display: flex; align-items: center; gap: 8px; flex: none; }
.po-search {
  width: 220px;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid var(--po-glass-line);
  background: var(--po-glass);
  backdrop-filter: blur(10px) saturate(140%);
  -webkit-backdrop-filter: blur(10px) saturate(140%);
  box-shadow: inset 0 1px 0 var(--po-glass-hi);
  color: var(--po-fg);
  font-size: 12.5px;
  outline: none;
  transition: border-color .15s ease, box-shadow .15s ease;
}
.po-search:focus {
  border-color: color-mix(in srgb, var(--po-accent) 65%, transparent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--po-accent) 18%, transparent);
}
.po-btn {
  padding: 6px 13px;
  border-radius: 999px;
  border: 1px solid var(--po-glass-line);
  background: var(--po-glass);
  backdrop-filter: blur(10px) saturate(140%);
  -webkit-backdrop-filter: blur(10px) saturate(140%);
  box-shadow: inset 0 1px 0 var(--po-glass-hi);
  color: var(--po-fg);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color .15s ease, background .15s ease, transform .15s ease;
}
.po-btn:hover {
  border-color: color-mix(in srgb, var(--po-accent) 45%, transparent);
  background: var(--po-glass-2);
  transform: translateY(-1px);
}
.po-btn:disabled { opacity: .5; cursor: default; }
.po-btn-primary {
  border-color: transparent;
  background: var(--po-accent);
  color: var(--po-bg);
}
.po-btn-primary:hover { filter: brightness(1.08); background: var(--po-accent); }
.po-back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px 3px 4px;
  border-radius: 7px;
  border: 0;
  background: transparent;
  color: var(--po-fg-dim);
  font-size: 12px;
  cursor: pointer;
}
.po-back:hover { background: var(--po-surface-2); color: var(--po-fg); }
.po-scroll { flex: 1; min-height: 0; overflow: auto; }
.po-home { padding: 16px 18px 28px; }
.po-sec { display: flex; align-items: baseline; gap: 8px; margin: 2px 0 10px; }
.po-sec-title { font-size: 12px; font-weight: 600; color: var(--po-fg-dim); letter-spacing: .4px; }
.po-sec-hint { font-size: 11px; color: var(--po-fg-dim); opacity: .8; }
.po-recent { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 6px; margin-bottom: 18px; }
.po-recent-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 168px;
  max-width: 200px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--po-line);
  background: var(--po-surface);
  cursor: pointer;
  text-align: left;
}
.po-recent-item:hover { border-color: color-mix(in srgb, var(--po-accent) 42%, transparent); background: var(--po-glass-2); transform: translateY(-1px); }
.po-recent-name { font-size: 12px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.po-recent-meta { font-size: 10.5px; color: var(--po-fg-dim); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.po-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(348px, 1fr));
  gap: 16px;
}
.po-grid-compact { grid-template-columns: repeat(auto-fill, minmax(264px, 1fr)); gap: 10px; }
.po-grid-compact .po-card { padding: 10px; gap: 8px; }
.po-grid-compact .po-mosaic { gap: 4px; }
.po-grid-compact .po-dots { display: none; }
.po-grid-compact .po-mini-list { max-height: 92px; }
.po-card-accent { height: 3px; border-radius: 999px; margin: -2px 0 1px; opacity: .92; filter: saturate(1.15); }
.po-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 15px;
  border-radius: var(--po-radius);
  border: 1px solid var(--po-glass-line);
  background: linear-gradient(158deg, var(--po-glass), var(--po-glass-2));
  backdrop-filter: blur(18px) saturate(155%);
  -webkit-backdrop-filter: blur(18px) saturate(155%);
  box-shadow: var(--po-shadow), inset 0 1px 0 var(--po-glass-hi);
  cursor: pointer;
  overflow: hidden;
  transition: border-color .18s ease, transform .18s ease, box-shadow .18s ease;
}
.po-card:hover {
  border-color: color-mix(in srgb, var(--po-accent) 52%, transparent);
  box-shadow: var(--po-shadow-hover), inset 0 1px 0 var(--po-glass-hi);
  transform: translateY(-2px);
}
.po-card-head { display: flex; align-items: flex-start; gap: 8px; }
.po-card-titles { flex: 1; min-width: 0; }
.po-card-name {
  font-size: 14.5px;
  font-weight: 650;
  letter-spacing: .1px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.po-card-meta { font-size: 11px; color: var(--po-fg-dim); margin-top: 3px; }
.po-bar { display: flex; height: 6px; border-radius: 999px; overflow: hidden; background: color-mix(in srgb, var(--po-surface-2) 80%, transparent); box-shadow: inset 0 1px 2px rgba(0,0,0,.18); }
.po-bar-seg { height: 100%; }
.po-dots { display: flex; flex-wrap: wrap; gap: 8px; font-size: 10.5px; color: var(--po-fg-dim); }
.po-dot { display: inline-flex; align-items: center; gap: 4px; }
.po-dot i { width: 6px; height: 6px; border-radius: 2px; display: inline-block; }
.po-mosaic {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-auto-rows: minmax(78px, auto);
  gap: 6px;
}
.po-mosaic-hero {
  grid-template-columns: 1.75fr 1fr 1fr;
  grid-template-rows: repeat(2, minmax(72px, auto));
  grid-auto-rows: auto;
}
.po-tile-hero { grid-column: 1; grid-row: 1 / span 2; }
.po-tile {
  position: relative;
  aspect-ratio: 4 / 3;
  border-radius: 11px;
  overflow: hidden;
  background: color-mix(in srgb, var(--po-surface-2) 68%, transparent);
  border: 1px solid color-mix(in srgb, var(--po-line) 78%, transparent);
  box-shadow: inset 0 1px 0 color-mix(in srgb, white 10%, transparent);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  transition: border-color .16s ease, transform .16s ease;
}
.po-mosaic-hero .po-tile { aspect-ratio: auto; }
.po-tile:hover { border-color: color-mix(in srgb, var(--po-accent) 50%, transparent); transform: translateY(-1px); }
.po-tile-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform .4s cubic-bezier(.2, .7, .3, 1), filter .3s ease;
}
.po-tile:hover .po-tile-img { transform: scale(1.06); filter: saturate(1.08) brightness(1.03); }
.po-tile-cap {
  position: absolute;
  left: 0; right: 0; bottom: 0;
  padding: 10px 6px 4px;
  font-size: 9.5px;
  color: var(--po-fg);
  background: linear-gradient(to top, var(--po-surface-3), transparent);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.po-tile-doc { padding: 8px; display: flex; flex-direction: column; gap: 4px; height: 100%; }
.po-tile-ext {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: .5px;
  text-transform: uppercase;
  color: var(--po-fg-dim);
}
.po-tile-title {
  font-size: 11px;
  font-weight: 500;
  line-height: 1.35;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  word-break: break-word;
}
.po-tile-file {
  margin-top: auto;
  font-size: 9.5px;
  color: var(--po-fg-dim);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.po-tile-more {
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: var(--po-fg-dim);
  gap: 2px;
}
.po-card-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.po-card-foot .po-meta { font-size: 10.5px; color: var(--po-fg-dim); }
.po-mini { display: flex; flex-direction: column; gap: 5px; border-top: 1px solid var(--po-line); padding-top: 8px; }
.po-mini-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 10.5px;
  letter-spacing: .3px;
  color: var(--po-fg-dim);
  padding: 0 2px;
}
.po-mini-hint { font-size: 10px; opacity: .85; }
.po-mini-list {
  max-height: 132px;
  overflow-y: auto;
  overscroll-behavior: contain;
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding-right: 5px;
  scrollbar-width: thin;
}
.po-mini-list::-webkit-scrollbar { width: 7px; }
.po-mini-list::-webkit-scrollbar-thumb {
  background: var(--po-line-strong);
  border-radius: 999px;
}
.po-mini-list::-webkit-scrollbar-track { background: transparent; }
.po-mini-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 2.5px 4px;
  border-radius: 6px;
  font-size: 11.5px;
  cursor: pointer;
}
.po-mini-row:hover {
  background: color-mix(in srgb, var(--po-accent) 14%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--po-accent) 22%, transparent);
}
.po-mini-dot { width: 5px; height: 5px; border-radius: 50%; flex: none; }
.po-mini-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--po-fg);
}
.po-mini-dir {
  flex: none;
  max-width: 45%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 10px;
  color: var(--po-fg-dim);
  opacity: .85;
}
.po-open {
  border: 0;
  background: transparent;
  color: var(--po-accent);
  font-size: 11.5px;
  cursor: pointer;
  padding: 2px 4px;
  border-radius: 6px;
  white-space: nowrap;
}
.po-open:hover { background: var(--po-surface-2); }
.po-chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.po-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid var(--po-line);
  background: transparent;
  color: var(--po-fg-dim);
  font-size: 11.5px;
  cursor: pointer;
}
.po-chip:hover { border-color: var(--po-line-strong); color: var(--po-fg); }
.po-chip-on {
  border-color: transparent;
  background: var(--po-surface-2);
  color: var(--po-fg);
  font-weight: 600;
}
.po-chip b { font-weight: 500; opacity: .75; }
.po-detail { display: flex; flex: 1; min-height: 0; }
.po-side {
  width: 262px;
  flex: none;
  border-right: 1px solid var(--po-glass-line);
  background: color-mix(in srgb, var(--po-surface) 38%, transparent);
  overflow: auto;
  padding: 10px;
}
.po-side-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 9px;
  border-radius: 9px;
  border: 0;
  background: transparent;
  color: var(--po-fg);
  font-size: 12.5px;
  cursor: pointer;
  text-align: left;
  transition: background .14s ease;
}
.po-side-item:hover { background: color-mix(in srgb, var(--po-accent) 13%, transparent); }
.po-side-item-on {
  background: color-mix(in srgb, var(--po-accent) 9%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--po-accent) 16%, transparent);
  font-weight: 600;
}
.po-side-name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.po-side-count { font-size: 10.5px; color: var(--po-fg-dim); }
.po-main { flex: 1; min-width: 0; overflow: auto; padding: 16px 18px 28px; }
.po-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.po-toolbar-right { margin-left: auto; display: flex; gap: 8px; }
.po-table { border-top: 1px solid var(--po-line); }
.po-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 6px;
  border-bottom: 1px solid var(--po-line);
}
.po-row:hover { background: var(--po-surface); }
.po-badge {
  flex: none;
  width: 38px;
  height: 24px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: .3px;
  text-transform: uppercase;
  background: var(--po-surface-2);
  color: var(--po-fg-dim);
}
.po-file { flex: 1; min-width: 0; }
.po-file-name { font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.po-file-dir { font-size: 10.5px; color: var(--po-fg-dim); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.po-meta { font-size: 10.5px; color: var(--po-fg-dim); white-space: nowrap; }
.po-col-size { width: 72px; text-align: right; }
.po-col-time { width: 96px; text-align: right; }
.po-empty, .po-error, .po-loading {
  padding: 40px 12px;
  text-align: center;
  color: var(--po-fg-dim);
  font-size: 12.5px;
}
.po-error { color: var(--po-k-pdf); }
.po-toast {
  position: absolute;
  left: 50%;
  bottom: 14px;
  transform: translateX(-50%);
  padding: 6px 14px;
  border-radius: 999px;
  background: var(--po-surface-3);
  border: 1px solid var(--po-line-strong);
  color: var(--po-fg);
  font-size: 12px;
  pointer-events: none;
  z-index: 5;
}
.po-spin {
  display: inline-block;
  width: 12px; height: 12px;
  border-radius: 50%;
  border: 2px solid var(--po-line-strong);
  border-top-color: var(--po-accent);
  animation: po-spin .8s linear infinite;
  vertical-align: -2px;
  margin-right: 6px;
}
@keyframes po-spin { to { transform: rotate(360deg); } }
@media (max-width: 720px) {
  .po-grid { grid-template-columns: 1fr; }
  .po-side { width: 180px; }
  .po-search { width: 140px; }
}
/* 不支持的浏览器退回不透明底，避免卡片变成半透明看不清 */
@supports not ((backdrop-filter: blur(2px)) or (-webkit-backdrop-filter: blur(2px))) {
  .po-card { background: var(--po-surface); }
  .po-header { background: var(--po-bg); }
  .po-search, .po-btn { background: var(--po-surface); }
}
@media (prefers-reduced-motion: reduce) {
  .po-card, .po-tile, .po-tile-img, .po-btn { transition: none; }
  .po-card:hover, .po-tile:hover { transform: none; }
  .po-tile:hover .po-tile-img { transform: none; }
}
.po-root[data-theme="clay"] {
  --po-bg: #f7f2ea;
  --po-surface: #fffdf9;
  --po-surface-2: #f4ede3;
  --po-surface-3: #ece2d4;
  --po-line: #e7ddcd;
  --po-line-strong: #d8c9b4;
  --po-fg: #2f2820;
  --po-fg-dim: #7c6f60;
  --po-accent: #b26a3c;
  --po-k-doc: #b26a3c;
  --po-k-image: #6c8a58;
  --po-k-pdf: #c0594a;
  --po-k-sheet: #c4903a;
  --po-k-slide: #94688c;
  --po-k-code: #7a6857;
  --po-k-media: #b25f79;
  --po-k-archive: #a4977f;
  --po-k-other: #c3b6a2;
}
.po-root[data-theme="ink"] {
  --po-bg: #101722;
  --po-surface: #172030;
  --po-surface-2: #1e2a3c;
  --po-surface-3: #26344a;
  --po-line: #26334a;
  --po-line-strong: #33455f;
  --po-fg: #e6eef8;
  --po-fg-dim: #94a6bd;
  --po-accent: #62a0ff;
  --po-k-doc: #62a0ff;
  --po-k-image: #46c08c;
  --po-k-pdf: #ef7268;
  --po-k-sheet: #e6b352;
  --po-k-slide: #9b86ef;
  --po-k-code: #7f93ab;
  --po-k-media: #e07cad;
  --po-k-archive: #6d7c8e;
  --po-k-other: #4b5a6e;
}
.po-root[data-theme="mono"] {
  --po-bg: #fafafa;
  --po-surface: #ffffff;
  --po-surface-2: #f5f5f5;
  --po-surface-3: #ededed;
  --po-line: #e6e6e6;
  --po-line-strong: #d2d2d2;
  --po-fg: #141414;
  --po-fg-dim: #767676;
  --po-accent: #1a1a1a;
  --po-k-doc: #242424;
  --po-k-image: #4a4a4a;
  --po-k-pdf: #333333;
  --po-k-sheet: #666666;
  --po-k-slide: #7d7d7d;
  --po-k-code: #575757;
  --po-k-media: #8c8c8c;
  --po-k-archive: #a6a6a6;
  --po-k-other: #c0c0c0;
}

/* 资料 / 待办 切换 */
.po-switch {
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--po-line);
  border-radius: 999px;
  background: var(--po-surface-2);
}
.po-switch-item {
  border: 0;
  background: transparent;
  color: var(--po-fg-dim);
  font: inherit;
  font-size: 12px;
  padding: 4px 12px;
  border-radius: 999px;
  cursor: pointer;
}
.po-switch-item:hover {
  color: var(--po-fg);
}
.po-switch-on {
  background: var(--po-surface);
  color: var(--po-fg);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
}

/* 待办分组 */
.po-todo-group {
  border: 1px solid var(--po-line);
  border-radius: 14px;
  background: var(--po-surface);
  margin-bottom: 14px;
  overflow: hidden;
}
.po-todo-group-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 14px;
  border-bottom: 1px solid var(--po-line);
  background: var(--po-surface-2);
}
.po-todo-group-name {
  font-weight: 600;
  font-size: 13px;
}
.po-todo-group-hint {
  font-size: 11px;
  color: var(--po-fg-dim);
}
.po-todo-group-head .po-open {
  margin-left: auto;
}

/* 待办条目 */
.po-todo-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--po-line);
}
.po-todo-row:last-of-type {
  border-bottom: 0;
}
.po-todo-row:hover {
  background: var(--po-surface-2);
}
.po-todo-done .po-todo-title {
  color: var(--po-fg-dim);
  text-decoration: line-through;
}
.po-check {
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  margin-top: 1px;
  padding: 0;
  border: 1.5px solid var(--po-line-strong);
  border-radius: 50%;
  background: transparent;
  color: #fff;
  font-size: 11px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.po-check:hover {
  border-color: var(--po-accent);
}
.po-check-on {
  background: var(--po-accent);
  border-color: var(--po-accent);
}
.po-todo-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.po-todo-title {
  font-size: 13px;
  line-height: 1.45;
  word-break: break-word;
}
.po-todo-note {
  font-size: 11.5px;
  color: var(--po-fg-dim);
  line-height: 1.5;
}
.po-todo-attach {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
}
.po-attach {
  max-width: 260px;
  padding: 2px 8px;
  border: 1px solid var(--po-line);
  border-radius: 999px;
  background: var(--po-surface-2);
  color: var(--po-fg-dim);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.po-attach:hover {
  color: var(--po-fg);
  border-color: var(--po-line-strong);
}
.po-todo-meta {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 6px;
}
.po-due {
  padding: 1px 8px;
  border: 1px solid var(--po-line);
  border-radius: 999px;
  color: var(--po-fg-dim);
  font-size: 11px;
}
.po-due-over {
  color: var(--po-k-pdf);
  border-color: var(--po-k-pdf);
}
.po-prio {
  padding: 1px 7px;
  border: 1px solid currentColor;
  border-radius: 999px;
  font-size: 10.5px;
}
.po-prio-high {
  color: var(--po-k-pdf);
}
.po-prio-mid {
  color: var(--po-k-sheet);
}
.po-prio-low {
  color: var(--po-fg-dim);
}
.po-tag {
  color: var(--po-fg-dim);
  font-size: 10.5px;
}
.po-todo-del {
  flex: 0 0 auto;
  padding: 0 2px;
  border: 0;
  background: transparent;
  color: var(--po-fg-dim);
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
  opacity: 0.55;
}
.po-todo-del:hover {
  color: var(--po-k-pdf);
  opacity: 1;
}
.po-todo-add {
  display: flex;
  gap: 8px;
  padding: 10px 14px;
  background: var(--po-surface-2);
}
.po-todo-input {
  flex: 1;
  min-width: 0;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--po-line);
  border-radius: 8px;
  background: var(--po-bg);
  color: var(--po-fg);
  font: inherit;
  font-size: 12.5px;
  outline: none;
}
.po-todo-input:focus {
  border-color: var(--po-accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--po-accent) 18%, transparent);
}
.po-todo-empty {
  padding: 12px 14px;
  color: var(--po-fg-dim);
  font-size: 12px;
}

/* 通用输入框（待办编辑） */
.po-input {
  width: 100%;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--po-line);
  border-radius: 8px;
  background: var(--po-bg);
  color: var(--po-fg);
  font: inherit;
  font-size: 12.5px;
  outline: none;
}
.po-input:focus {
  border-color: var(--po-accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--po-accent) 18%, transparent);
}
textarea.po-input {
  height: auto;
  padding: 7px 10px;
  line-height: 1.5;
  resize: vertical;
}
.po-select {
  width: auto;
  min-width: 160px;
  max-width: 320px;
  padding-right: 6px;
  cursor: pointer;
}
.po-todo-edit {
  flex: 0 0 auto;
  padding: 0 3px;
  border: 0;
  background: transparent;
  color: var(--po-fg-dim);
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  opacity: 0.55;
}
.po-todo-edit:hover {
  color: var(--po-accent);
  opacity: 1;
}
.po-todo-editing {
  display: block;
  background: var(--po-surface-2);
}

/* 待办编辑表单 */
.po-editor {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}
.po-editor-main {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.po-editor-grid {
  display: grid;
  grid-template-columns: 150px 110px minmax(0, 1fr);
  gap: 8px;
}
.po-field {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.po-field-label {
  font-size: 10.5px;
  color: var(--po-fg-dim);
}
.po-editor-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

/* 空状态：还没有任何清单 */
.po-intro {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 22px 24px;
  border: 1px solid var(--po-line);
  border-radius: 14px;
  background: var(--po-surface);
}
.po-intro-title {
  font-size: 15px;
  font-weight: 600;
}
.po-intro-text {
  max-width: 620px;
  color: var(--po-fg-dim);
  font-size: 12.5px;
  line-height: 1.7;
}
.po-code {
  margin: 0;
  padding: 12px 14px;
  max-width: 640px;
  overflow: auto;
  border: 1px solid var(--po-line);
  border-radius: 10px;
  background: var(--po-surface-2);
  color: var(--po-fg);
  font-family: "Cascadia Code", "Consolas", "SF Mono", monospace;
  font-size: 11.5px;
  line-height: 1.7;
  white-space: pre;
}
.po-intro-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.po-intro-hint {
  color: var(--po-fg-dim);
  font-size: 11.5px;
}
`


    // ── 小工具 ──────────────────────────────────────────────────────────────
    function pad(value) {
      return String(value).padStart(2, '0')
    }

    function formatBytes(bytes) {
      const value = Number(bytes)
      if (!Number.isFinite(value) || value <= 0) return '0 B'
      const units = ['B', 'KB', 'MB', 'GB', 'TB']
      let size = value
      let unit = 0
      while (size >= 1024 && unit < units.length - 1) {
        size /= 1024
        unit += 1
      }
      const rounded = size >= 100 || unit === 0 ? Math.round(size) : Math.round(size * 10) / 10
      return `${rounded} ${units[unit]}`
    }

    function formatTime(ms) {
      if (!ms || typeof ms !== 'number') return '—'
      const date = new Date(ms)
      if (Number.isNaN(date.getTime())) return '—'
      const diff = Date.now() - ms
      if (diff < 0) return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
      if (diff < 60 * 1000) return '刚刚'
      if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)} 分钟前`
      if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / 3600000)} 小时前`
      if (diff < 30 * 24 * 60 * 60 * 1000) return `${Math.floor(diff / 86400000)} 天前`
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    }

    function splitRel(rel) {
      const text = String(rel || '')
      const index = text.lastIndexOf('/')
      if (index < 0) return { name: text, dir: '' }
      return { name: text.slice(index + 1), dir: text.slice(0, index) }
    }

    function extOfFile(rel) {
      const { name } = splitRel(rel)
      const index = name.lastIndexOf('.')
      if (index <= 0) return ''
      return name.slice(index + 1).toLowerCase()
    }

    function thumbUrl(project, rel) {
      return `${THUMB_API}?project=${encodeURIComponent(project)}&rel=${encodeURIComponent(rel)}`
    }

    // ── 数据 ────────────────────────────────────────────────────────────────
    async function fetchTree(force) {
      const url = force ? `${TREE_API}?refresh=1` : TREE_API
      const response = await fetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      if (!response.ok) throw new Error(`服务返回 HTTP ${response.status}`)
      const data = await response.json()
      if (!data || data.ok !== true) throw new Error((data && data.error) || '扫描失败')
      if (!Array.isArray(data.projects)) data.projects = []
      return data
    }

    async function postReveal(project, rel) {
      const response = await fetch(REVEAL_API, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project, rel }),
      })
      let data = null
      try {
        data = await response.json()
      } catch {
        data = null
      }
      if (!response.ok || !data || data.ok !== true) {
        throw new Error((data && data.error) || `服务返回 HTTP ${response.status}`)
      }
      return data
    }

    async function fetchTodos() {
      const response = await fetch(TODO_API, { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      if (!response.ok) throw new Error(`服务返回 HTTP ${response.status}`)
      const data = await response.json()
      if (!data || data.ok !== true) throw new Error((data && data.error) || '读取待办失败')
      if (!Array.isArray(data.projects)) data.projects = []
      return data
    }

    async function postTodo(payload) {
      const response = await fetch(TODO_API, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      let data = null
      try {
        data = await response.json()
      } catch {
        data = null
      }
      if (!response.ok || !data || data.ok !== true) {
        throw new Error((data && data.error) || `服务返回 HTTP ${response.status}`)
      }
      if (!Array.isArray(data.projects)) data.projects = []
      return data
    }

    // ── 图标 ────────────────────────────────────────────────────────────────
    function PanelIcon(props) {
      const size = props && typeof props.size === 'number' && props.size > 0 ? props.size : 16
      const active = !!(props && props.active)
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
          focusable: 'false',
          style: { display: 'block', opacity: active ? 1 : 0.82 },
        },
        h('path', { d: 'M3 7.4A1.6 1.6 0 0 1 4.6 5.8h4.1l1.7 2.1h8.9A1.6 1.6 0 0 1 21 9.5v8.1a1.6 1.6 0 0 1-1.6 1.6H4.6A1.6 1.6 0 0 1 3 17.6V7.4Z' }),
        h('path', { d: 'M3 11.2h18' }),
        h('path', { d: 'M7.4 14.2h3.1M7.4 16.6h6.3' }),
      )
    }

    // ── 类型分布条 ──────────────────────────────────────────────────────────
    function kindsOf(project) {
      const kinds = project && project.kinds && typeof project.kinds === 'object' ? project.kinds : null
      if (kinds) return kinds
      const counted = {}
      const files = project && Array.isArray(project.files) ? project.files : []
      for (const file of files) {
        const bucket = kindOf(file[3])
        counted[bucket] = (counted[bucket] || 0) + 1
      }
      return counted
    }

    function KindBar({ kinds }) {
      const total = KIND_ORDER.reduce((sum, key) => sum + (kinds[key] || 0), 0)
      if (!total) {
        return h('div', { className: 'po-bar' }, null)
      }
      return h(
        'div',
        { className: 'po-bar' },
        KIND_ORDER.filter((key) => kinds[key] > 0).map((key) =>
          h('span', {
            key,
            className: 'po-bar-seg',
            style: { width: `${(kinds[key] / total) * 100}%`, background: KIND_COLOR[key] },
            title: `${KIND_LABEL[key]} ${kinds[key]}`,
          }),
        ),
      )
    }

    function KindDots({ kinds }) {
      const entries = KIND_ORDER.filter((key) => kinds[key] > 0).sort((a, b) => kinds[b] - kinds[a])
      if (!entries.length) return null
      return h(
        'div',
        { className: 'po-dots' },
        entries.slice(0, 5).map((key) =>
          h(
            'span',
            { key, className: 'po-dot' },
            h('i', { style: { background: KIND_COLOR[key] } }),
            `${KIND_LABEL[key]} ${kinds[key]}`,
          ),
        ),
      )
    }

    // ── 卡片里的预览格子 ────────────────────────────────────────────────────
    function PreviewTile({ project, file, onOpen, hero }) {
      const rel = file[0]
      const ext = file[3] || extOfFile(rel)
      const title = file[4] || ''
      const { name } = splitRel(rel)
      const kind = kindOf(ext)
      const [broken, setBroken] = useState(false)

      const common = {
        className: hero ? 'po-tile po-tile-hero' : 'po-tile',
        title: rel,
        onClick: (event) => {
          event.stopPropagation()
          onOpen(project, rel)
        },
        role: 'button',
        tabIndex: 0,
      }

      if (kind === 'image' && THUMBABLE.has(ext) && !broken) {
        return h(
          'div',
          common,
          h('img', {
            className: 'po-tile-img',
            src: thumbUrl(project, rel),
            alt: name,
            loading: 'lazy',
            decoding: 'async',
            onError: () => setBroken(true),
          }),
          h('div', { className: 'po-tile-cap' }, name),
        )
      }

      if (kind === 'doc' || kind === 'pdf') {
        return h(
          'div',
          common,
          h(
            'div',
            { className: 'po-tile-doc' },
            h('div', { className: 'po-tile-ext' }, ext || 'md'),
            h('div', { className: 'po-tile-title' }, title || name),
            h('div', { className: 'po-tile-file' }, name),
          ),
        )
      }

      return h(
        'div',
        common,
        h(
          'div',
          { className: 'po-tile-doc' },
          h('div', { className: 'po-tile-ext', style: { color: KIND_COLOR[kind] } }, ext || 'file'),
          h('div', { className: 'po-tile-file' }, name),
        ),
      )
    }

    // ── 卡片里的文件清单（滚轮粗看）──────────────────────────────────────────
    function MiniFileList({ project, onOpen }) {
      const files = useMemo(() => {
        const list = Array.isArray(project.files) ? project.files : []
        let rows = list.filter((file) => !isNoiseFile(file[0], file[3] || extOfFile(file[0])))
        if (!rows.length) rows = list.slice()
        rows.sort((a, b) => (b[2] || 0) - (a[2] || 0))
        return rows.slice(0, MINI_LIST_MAX)
      }, [project.files])

      const total = project.fileCount || 0

      return h(
        'div',
        { className: 'po-mini' },
        h(
          'div',
          { className: 'po-mini-head' },
          h('span', null, '文件清单'),
          h('span', { className: 'po-mini-hint' }, total > files.length ? `${total} 个 · 滚轮看前 ${files.length}` : `${total} 个`),
        ),
        files.length
          ? h(
              'div',
              {
                className: 'po-mini-list',
                onWheel: (event) => {
                  // 卡内列表自己滚，不把页面一起带走
                  const node = event.currentTarget
                  if (node.scrollHeight > node.clientHeight) event.stopPropagation()
                },
              },
              files.map((file) => {
                const rel = file[0]
                const ext = file[3] || extOfFile(rel)
                const { name, dir } = splitRel(rel)
                return h(
                  'div',
                  {
                    key: rel,
                    className: 'po-mini-row',
                    title: rel,
                    onClick: (event) => {
                      event.stopPropagation()
                      onOpen(project.name, rel)
                    },
                  },
                  h('i', { className: 'po-mini-dot', style: { background: KIND_COLOR[kindOf(ext)] } }),
                  h('span', { className: 'po-mini-name' }, name),
                  h('span', { className: 'po-mini-dir' }, dir || ext || ''),
                )
              }),
            )
          : h('div', { className: 'po-empty', style: { padding: '10px 0' } }, '这个项目还没有文件'),
      )
    }

    function ProjectCard({ project, onOpen, onReveal }) {
      const kinds = kindsOf(project)
      const highlights = Array.isArray(project.highlights) ? project.highlights : []
      const shown = highlights.slice(0, 5)
      const rest = project.fileCount - shown.length
      const dominant = KIND_ORDER.slice().sort((a, b) => (kinds[b] || 0) - (kinds[a] || 0))[0]
      const accent = kinds[dominant] ? KIND_COLOR[dominant] : 'transparent'
      const hero = shown.length >= 5 && kindOf(shown[0][3] || extOfFile(shown[0][0])) === 'image'

      return h(
        'div',
        {
          className: 'po-card',
          onClick: () => onOpen(project.name, ''),
          role: 'button',
          tabIndex: 0,
          title: `${project.name}　·　点击查看全部文件`,
        },
        h('div', { className: 'po-card-accent', style: { background: accent } }),
        h(
          'div',
          { className: 'po-card-head' },
          h(
            'div',
            { className: 'po-card-titles' },
            h('div', { className: 'po-card-name', title: project.path || project.name }, project.name),
            h(
              'div',
              { className: 'po-card-meta' },
              `${project.fileCount} 个文件 · ${formatBytes(project.bytes)} · 更新于 ${formatTime(project.newest)}`,
            ),
          ),
        ),
        h(KindBar, { kinds }),
        h(KindDots, { kinds }),
        shown.length
          ? h(
              'div',
              { className: hero ? 'po-mosaic po-mosaic-hero' : 'po-mosaic' },
              shown.map((file, index) =>
                h(PreviewTile, {
                  key: file[0],
                  project: project.name,
                  file,
                  onOpen,
                  hero: hero && index === 0,
                }),
              ),
              !hero && rest > 0
                ? h(
                    'div',
                    {
                      className: 'po-tile po-tile-more',
                      onClick: (event) => {
                        event.stopPropagation()
                        onOpen(project.name, '')
                      },
                      role: 'button',
                      tabIndex: 0,
                    },
                    h('span', null, `还有 ${rest} 个`),
                    h('span', { style: { opacity: 0.7 } }, '查看全部'),
                  )
                : null,
            )
          : null,
        h(MiniFileList, { project, onOpen }),
        h(
          'div',
          { className: 'po-card-foot' },
          h('span', { className: 'po-meta' }, project.dirCount ? `${project.dirCount} 个子文件夹` : '根目录'),
          h(
            'div',
            { style: { display: 'flex', gap: 4 } },
            h(
              'button',
              {
                className: 'po-open',
                onClick: (event) => {
                  event.stopPropagation()
                  onReveal(project.name, '')
                },
                title: '在资源管理器中打开',
              },
              '打开文件夹',
            ),
            h(
              'button',
              { className: 'po-open', onClick: () => onOpen(project.name, '') },
              `查看全部 ${project.fileCount} 个 ›`,
            ),
          ),
        ),
      )
    }

    // ── 主面板 ──────────────────────────────────────────────────────────────
    // ── 待办 ────────────────────────────────────────────────────────────────
    function shiftIso(iso, days) {
      const date = new Date(`${iso}T00:00:00`)
      if (Number.isNaN(date.getTime())) return iso
      date.setDate(date.getDate() + days)
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    }

    function TodoEditor({ draft, busy, onChange, onSave, onCancel }) {
      const field = (key, extra) =>
        Object.assign(
          {
            className: 'po-input',
            value: draft[key],
            onChange: (event) => onChange(key, event.target.value),
          },
          extra || {},
        )
      return h(
        'div',
        { className: 'po-editor' },
        h(
          'div',
          { className: 'po-editor-main' },
          h('input', field('title', { placeholder: '待办标题', autoFocus: true })),
          h(
            'div',
            { className: 'po-editor-grid' },
            h(
              'label',
              { className: 'po-field' },
              h('span', { className: 'po-field-label' }, '截止日期'),
              h('input', field('due', { type: 'date' })),
            ),
            h(
              'label',
              { className: 'po-field' },
              h('span', { className: 'po-field-label' }, '优先级'),
              h(
                'select',
                { className: 'po-input', value: draft.priority, onChange: (event) => onChange('priority', event.target.value) },
                h('option', { value: '' }, '无'),
                h('option', { value: 'high' }, '高'),
                h('option', { value: 'mid' }, '中'),
                h('option', { value: 'low' }, '低'),
              ),
            ),
            h(
              'label',
              { className: 'po-field' },
              h('span', { className: 'po-field-label' }, '标签'),
              h('input', field('tags', { placeholder: '空格或逗号分隔' })),
            ),
          ),
          h('input', field('note', { placeholder: '备注（可留空）' })),
          h('textarea', field('attachments', { rows: 2, placeholder: '附件：每行一个项目内相对路径' })),
        ),
        h(
          'div',
          { className: 'po-editor-actions' },
          h('button', { className: 'po-btn po-btn-primary', onClick: onSave, disabled: busy }, busy ? '保存中…' : '保存'),
          h('button', { className: 'po-btn', onClick: onCancel, disabled: busy }, '取消'),
        ),
      )
    }

    function TodoRow({
      project,
      item,
      today,
      busy,
      editing,
      draft,
      onChange,
      onSave,
      onCancel,
      onEdit,
      onToggle,
      onRemove,
      onReveal,
    }) {
      if (editing) {
        return h(
          'div',
          { className: 'po-todo-row po-todo-editing' },
          h(TodoEditor, { draft, busy, onChange, onSave, onCancel }),
        )
      }
      const overdue = !item.done && item.due && today ? item.due < today : false
      return h(
        'div',
        { className: `po-todo-row${item.done ? ' po-todo-done' : ''}` },
        h(
          'button',
          {
            className: `po-check${item.done ? ' po-check-on' : ''}`,
            onClick: () => onToggle(item),
            disabled: busy,
            title: item.done ? '标记为未完成' : '标记为完成',
          },
          item.done ? '✓' : '',
        ),
        h(
          'div',
          { className: 'po-todo-body' },
          h(
            'div',
            { className: 'po-todo-title', onClick: () => onEdit(item), title: '点击编辑这条待办' },
            item.title,
          ),
          item.note ? h('div', { className: 'po-todo-note' }, item.note) : null,
          item.attachments && item.attachments.length
            ? h(
                'div',
                { className: 'po-todo-attach' },
                item.attachments.map((file) =>
                  h(
                    'button',
                    {
                      key: file,
                      className: 'po-attach',
                      onClick: (event) => {
                        event.stopPropagation()
                        onReveal(project, file)
                      },
                      title: file,
                    },
                    '附件 · ' + splitRel(file).name,
                  ),
                ),
              )
            : null,
        ),
        h(
          'div',
          { className: 'po-todo-meta' },
          item.due
            ? h('span', { className: `po-due${overdue ? ' po-due-over' : ''}` }, `${overdue ? '逾期 ' : ''}${item.due}`)
            : null,
          item.priority
            ? h('span', { className: `po-prio po-prio-${item.priority}` }, PRIORITY_LABEL[item.priority] || item.priority)
            : null,
          (item.tags || []).map((tag) => h('span', { key: tag, className: 'po-tag' }, `#${tag}`)),
        ),
        h('button', { className: 'po-todo-edit', onClick: () => onEdit(item), disabled: busy, title: '编辑这条待办' }, '✎'),
        h('button', { className: 'po-todo-del', onClick: () => onRemove(item), disabled: busy, title: '删除这条待办' }, '×'),
      )
    }

    function Panel() {
      const [data, setData] = useState(null)
      const [loading, setLoading] = useState(false)
      const [error, setError] = useState('')
      const [view, setView] = useState('home')
      const [selected, setSelected] = useState('')
      const [query, setQuery] = useState('')
      const [homeSort, setHomeSort] = useState('recent')
      const [kind, setKind] = useState('all')
      const [fileSort, setFileSort] = useState('recent')
      const [limit, setLimit] = useState(PAGE_STEP)
      const [toast, setToast] = useState('')
      const [density, setDensity] = useState(() => {
        try {
          return localStorage.getItem('po-density') === 'compact' ? 'compact' : 'comfort'
        } catch {
          return 'comfort'
        }
      })
      const [theme, setTheme] = useState(readTheme)
      const [mode, setMode] = useState('files')
      const [todos, setTodos] = useState(null)
      const [todoLoading, setTodoLoading] = useState(false)
      const [todoError, setTodoError] = useState('')
      const [todoFilter, setTodoFilter] = useState('open')
      const [todoGroup, setTodoGroup] = useState('project')
      const [todoDraft, setTodoDraft] = useState({})
      const [todoBusy, setTodoBusy] = useState('')
      const [editingKey, setEditingKey] = useState('')
      const [editDraft, setEditDraft] = useState(null)
      const [newListProject, setNewListProject] = useState('')

      const pickTheme = useCallback((next) => {
        setTheme(next)
        try {
          localStorage.setItem(THEME_KEY, next)
        } catch {
          /* 隐私模式下 localStorage 可能不可写，忽略 */
        }
      }, [])

      const cycleTheme = useCallback(() => {
        const index = THEMES.findIndex((item) => item.id === theme)
        const next = THEMES[(index + 1) % THEMES.length]
        pickTheme(next.id)
      }, [theme, pickTheme])

      const themeLabel = (THEMES.find((item) => item.id === theme) || THEMES[0]).label

      const toggleDensity = useCallback(() => {
        setDensity((current) => {
          const next = current === 'compact' ? 'comfort' : 'compact'
          try {
            localStorage.setItem('po-density', next)
          } catch {
            /* 隐私模式下 localStorage 可能不可写，忽略 */
          }
          return next
        })
      }, [])

      const aliveRef = useRef(true)
      const toastTimer = useRef(0)

      const showToast = useCallback((text) => {
        setToast(String(text || ''))
        if (toastTimer.current) clearTimeout(toastTimer.current)
        toastTimer.current = setTimeout(() => {
          if (aliveRef.current) setToast('')
        }, 2400)
      }, [])

      const load = useCallback(
        async (force) => {
          setLoading(true)
          setError('')
          try {
            const next = await fetchTree(force)
            if (!aliveRef.current) return
            setData(next)
          } catch (err) {
            if (!aliveRef.current) return
            setError(err && err.message ? err.message : String(err))
          } finally {
            if (aliveRef.current) setLoading(false)
          }
        },
        [],
      )

      useEffect(() => {
        aliveRef.current = true
        load(false)
        return () => {
          aliveRef.current = false
          if (toastTimer.current) clearTimeout(toastTimer.current)
        }
      }, [load])

      const loadTodos = useCallback(async () => {
        setTodoLoading(true)
        setTodoError('')
        try {
          const next = await fetchTodos()
          if (!aliveRef.current) return
          setTodos(next)
        } catch (err) {
          if (!aliveRef.current) return
          setTodoError(err && err.message ? err.message : String(err))
        } finally {
          if (aliveRef.current) setTodoLoading(false)
        }
      }, [])

      useEffect(() => {
        loadTodos()
      }, [loadTodos])

      const applyTodos = useCallback(
        (payload, doneText) => {
          const key = payload.line != null ? `${payload.project}:${payload.line}` : String(payload.project || '')
          setTodoBusy(key)
          postTodo(payload)
            .then((next) => {
              if (!aliveRef.current) return
              setTodos(next)
              if (doneText) showToast(doneText)
            })
            .catch((err) => {
              if (aliveRef.current) showToast(`操作失败：${err && err.message ? err.message : err}`)
            })
            .then(() => {
              if (aliveRef.current) setTodoBusy('')
            })
        },
        [showToast],
      )

      const addTodo = useCallback(
        (project) => {
          const text = String((todoDraft && todoDraft[project]) || '').trim()
          if (!text) return
          setTodoDraft((prev) => ({ ...prev, [project]: '' }))
          applyTodos({ op: 'add', project, title: text }, '已加进待办')
        },
        [todoDraft, applyTodos],
      )

      const startEdit = useCallback((projectName, item) => {
        setEditingKey(`${projectName}:${item.line}`)
        setEditDraft({
          title: item.title || '',
          due: item.due || '',
          priority: item.priority || '',
          tags: (item.tags || []).join(' '),
          note: item.note || '',
          attachments: (item.attachments || []).join('\n'),
        })
      }, [])

      const changeEdit = useCallback((key, value) => {
        setEditDraft((prev) => (prev ? { ...prev, [key]: value } : prev))
      }, [])

      const cancelEdit = useCallback(() => {
        setEditingKey('')
        setEditDraft(null)
      }, [])

      const saveEdit = useCallback(
        (projectName, item) => {
          const draft = editDraft || {}
          if (!String(draft.title || '').trim()) {
            showToast('标题不能为空')
            return
          }
          setEditingKey('')
          applyTodos(
            {
              op: 'update',
              project: projectName,
              line: item.line,
              expectTitle: item.title,
              title: String(draft.title).trim(),
              due: String(draft.due || '').trim(),
              priority: String(draft.priority || '').trim(),
              tags: String(draft.tags || '')
                .split(/[,，\s]+/)
                .map((tag) => tag.replace(/^#/, '').trim())
                .filter(Boolean),
              note: String(draft.note || '').trim(),
              attachments: String(draft.attachments || '')
                .split('\n')
                .map((file) => file.trim())
                .filter(Boolean),
            },
            '已保存修改',
          )
        },
        [editDraft, applyTodos, showToast],
      )

      const createList = useCallback(
        (projectName) => {
          const target = String(projectName || '').trim()
          if (!target) {
            showToast('先选一个项目')
            return
          }
          applyTodos({ op: 'create', project: target }, '已新建 TODO.md，可以开始加待办了')
        },
        [applyTodos, showToast],
      )

      const projects = data && Array.isArray(data.projects) ? data.projects : []

      const reveal = useCallback(
        (project, rel) => {
          postReveal(project, rel)
            .then(() => showToast(rel ? '已在资源管理器中定位' : '已打开文件夹'))
            .catch((err) => showToast(`打开失败：${err && err.message ? err.message : err}`))
        },
        [showToast],
      )

      const copyPath = useCallback(
        (text) => {
          const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : null
          if (!clipboard || typeof clipboard.writeText !== 'function') {
            showToast('当前环境不支持剪贴板')
            return
          }
          clipboard.writeText(text).then(
            () => showToast('路径已复制'),
            () => showToast('复制失败'),
          )
        },
        [showToast],
      )

      /** 点卡片里的格子：进项目详情；点「打开文件夹」之类才用 reveal。 */
      const openProject = useCallback((name) => {
        setSelected(name)
        setKind('all')
        setFileSort('recent')
        setQuery('')
        setView('project')
      }, [])

      const trimmedQuery = query.trim().toLowerCase()

      // —— 首页：项目排序 & 最近改动
      const homeProjects = useMemo(() => {
        const list = projects.slice()
        if (homeSort === 'name') {
          list.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))
        } else if (homeSort === 'size') {
          list.sort((a, b) => b.bytes - a.bytes)
        } else if (homeSort === 'files') {
          list.sort((a, b) => b.fileCount - a.fileCount)
        } else {
          list.sort((a, b) => (b.newest || 0) - (a.newest || 0))
        }
        return list
      }, [projects, homeSort])

      const recentFiles = useMemo(() => {
        const list = []
        for (const project of projects) {
          const files = Array.isArray(project.files) ? project.files : []
          for (const file of files) {
            if (isNoiseFile(file[0], file[3])) continue
            list.push({ project: project.name, rel: file[0], size: file[1], mtime: file[2], ext: file[3] })
          }
        }
        list.sort((a, b) => b.mtime - a.mtime)
        return list.slice(0, RECENT_COUNT)
      }, [projects])

      // —— 搜索：跨项目
      const searchRows = useMemo(() => {
        if (!trimmedQuery) return []
        const hits = []
        for (const project of projects) {
          const files = Array.isArray(project.files) ? project.files : []
          for (const file of files) {
            const rel = file[0]
            if (!rel.toLowerCase().includes(trimmedQuery)) continue
            hits.push({ project: project.name, rel, size: file[1], mtime: file[2], ext: file[3] })
          }
        }
        hits.sort((a, b) => b.mtime - a.mtime)
        return hits
      }, [projects, trimmedQuery])

      const searchGroups = useMemo(() => {
        if (!trimmedQuery) return []
        const map = new Map()
        for (const row of searchRows.slice(0, SEARCH_LIMIT)) {
          if (!map.has(row.project)) map.set(row.project, [])
          map.get(row.project).push(row)
        }
        return Array.from(map.entries())
      }, [trimmedQuery, searchRows])

      // —— 详情：当前项目
      const current = useMemo(() => {
        if (!selected) return null
        return projects.find((project) => project.name === selected) || null
      }, [projects, selected])

      const currentKinds = useMemo(() => (current ? kindsOf(current) : {}), [current])

      const detailRows = useMemo(() => {
        if (!current) return []
        const files = Array.isArray(current.files) ? current.files : []
        const rows = files
          .map((file) => ({ project: current.name, rel: file[0], size: file[1], mtime: file[2], ext: file[3] }))
          .filter((row) => kind === 'all' || kindOf(row.ext) === kind)
        rows.sort((a, b) => {
          if (fileSort === 'size') return b.size - a.size
          if (fileSort === 'name') return a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0
          return b.mtime - a.mtime
        })
        return rows
      }, [current, kind, fileSort])

      useEffect(() => {
        setLimit(PAGE_STEP)
      }, [selected, kind, fileSort])

      const root = data && typeof data.root === 'string' ? data.root : ''
      const totals = data && data.totals ? data.totals : { projects: projects.length, files: 0, bytes: 0 }

      // —— 待办页：过滤 / 分组
      const todoProjects = todos && Array.isArray(todos.projects) ? todos.projects : []
      const todoTotals =
        (todos && todos.totals) || { projects: todoProjects.length, lists: 0, items: 0, open: 0, done: 0, overdue: 0, today: 0, week: 0 }
      const todayText = todos && typeof todos.today === 'string' ? todos.today : ''

      const todoMatches = (item) => {
        if (todoFilter === 'open') return !item.done
        if (todoFilter === 'done') return item.done
        if (todoFilter === 'overdue') return !item.done && !!item.due && !!todayText && item.due < todayText
        return true
      }

      const todoGroups = useMemo(() => {
        if (todoGroup === 'project') {
          return todoProjects
            .filter((project) => project.hasList)
            .map((project) => ({
              key: `p:${project.name}`,
              title: project.name,
              hint: `${project.stats.open} 项未完成 · ${project.stats.done} 项已完成`,
              project,
              rows: project.items.filter(todoMatches).map((item) => ({ project: project.name, item })),
            }))
        }

        const all = []
        for (const project of todoProjects) {
          if (!project.hasList) continue
          for (const item of project.items) {
            if (todoMatches(item)) all.push({ project: project.name, item })
          }
        }
        all.sort((left, right) => {
          const a = left.item
          const b = right.item
          if (a.done !== b.done) return a.done ? 1 : -1
          if (a.due !== b.due) {
            if (!a.due) return 1
            if (!b.due) return -1
            return a.due < b.due ? -1 : 1
          }
          const rank = (PRIORITY_RANK[a.priority] == null ? 3 : PRIORITY_RANK[a.priority]) - (PRIORITY_RANK[b.priority] == null ? 3 : PRIORITY_RANK[b.priority])
          if (rank !== 0) return rank
          return left.project.localeCompare(right.project, 'zh-Hans-CN')
        })

        if (todoGroup === 'time') {
          const bucketOf = (row) => {
            const item = row.item
            if (item.done) return 'done'
            if (!item.due) return 'nodue'
            if (!todayText) return 'later'
            if (item.due < todayText) return 'overdue'
            if (item.due === todayText) return 'today'
            if (item.due <= shiftIso(todayText, 7)) return 'week'
            return 'later'
          }
          const titles = { overdue: '逾期', today: '今天', week: '七天内', later: '以后', nodue: '没有日期', done: '已完成' }
          return ['overdue', 'today', 'week', 'later', 'nodue', 'done']
            .map((key) => {
              const rows = all.filter((row) => bucketOf(row) === key)
              if (!rows.length) return null
              return { key: `t:${key}`, title: titles[key], hint: `${rows.length} 项`, rows }
            })
            .filter(Boolean)
        }

        const titles = { high: '高优先级', mid: '中优先级', low: '低优先级', '': '没设优先级' }
        return ['high', 'mid', 'low', '']
          .map((key) => {
            const rows = all.filter((row) => (row.item.priority || '') === key)
            if (!rows.length) return null
            return { key: `r:${key || 'none'}`, title: titles[key], hint: `${rows.length} 项`, rows }
          })
          .filter(Boolean)
      }, [todoProjects, todoGroup, todoFilter, todayText])

      const missingLists = todoProjects.filter((project) => !project.hasList)

      const todoAddRow = (projectName) =>
        h(
          'div',
          { className: 'po-todo-add' },
          h('input', {
            className: 'po-todo-input',
            type: 'text',
            placeholder: '加一条：写标题，回车保存（可带 @2026-12-01 !high #标签）',
            value: (todoDraft && todoDraft[projectName]) || '',
            onChange: (event) => {
              const value = event.target.value
              setTodoDraft((prev) => ({ ...prev, [projectName]: value }))
            },
            onKeyDown: (event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                addTodo(projectName)
              }
            },
          }),
          h('button', { className: 'po-btn', onClick: () => addTodo(projectName) }, '添加'),
        )

      const pickerValue = newListProject || (todoProjects[0] ? todoProjects[0].name : '')
      const noLists = !!todos && todoTotals.lists === 0

      const introBlock = h(
        'div',
        { className: 'po-intro' },
        h('div', { className: 'po-intro-title' }, '还没有待办清单'),
        h(
          'div',
          { className: 'po-intro-text' },
          '待办不存插件的数据库，就写在每个项目文件夹里的 TODO.md 里：你、我、任何编辑器都能改，也能跟着项目一起走。先在下面选一个项目建清单。',
        ),
        h(
          'pre',
          { className: 'po-code' },
          '- [ ] 把访谈整理成稿 @2026-12-03 !high #写作\n  - 说明：先跑一遍 whisper\n  - 附件：访谈.md',
        ),
        h(
          'div',
          { className: 'po-intro-row' },
          h(
            'select',
            {
              className: 'po-input po-select',
              value: pickerValue,
              onChange: (event) => setNewListProject(event.target.value),
            },
            todoProjects.map((project) => h('option', { key: project.name, value: project.name }, project.name)),
          ),
          h('button', { className: 'po-btn po-btn-primary', onClick: () => createList(pickerValue) }, '创建 TODO.md'),
        ),
        h(
          'div',
          { className: 'po-intro-hint' },
          '建好后这里会按项目列出所有待办；已经手动写过 TODO.md 的项目会自动出现，不用再建。',
        ),
      )

      const todoBody = noLists
        ? introBlock
        : [
            h(
              'div',
              { className: 'po-chips', style: { marginBottom: 8 } },
              [
                ['open', '未完成'],
                ['overdue', '逾期'],
                ['done', '已完成'],
                ['all', '全部'],
              ].map(([key, label]) =>
                h(
                  'button',
                  {
                    key,
                    className: `po-chip${todoFilter === key ? ' po-chip-on' : ''}`,
                    onClick: () => setTodoFilter(key),
                  },
                  label,
                ),
              ),
            ),
            h(
              'div',
              { className: 'po-chips', style: { marginBottom: 14 } },
              [
                ['project', '按项目'],
                ['time', '按时间'],
                ['priority', '按优先级'],
              ].map(([key, label]) =>
                h(
                  'button',
                  {
                    key,
                    className: `po-chip${todoGroup === key ? ' po-chip-on' : ''}`,
                    onClick: () => setTodoGroup(key),
                  },
                  label,
                ),
              ),
            ),
            todoLoading && !todos
              ? h('div', { className: 'po-loading' }, h('span', { className: 'po-spin' }), '正在读取待办…')
              : todoGroups.length === 0
                ? h('div', { className: 'po-empty' }, '这个筛选下没有待办')
                : todoGroups.map((group) =>
                    h(
                      'div',
                      { className: 'po-todo-group', key: group.key },
                      h(
                        'div',
                        { className: 'po-todo-group-head' },
                        h('span', { className: 'po-todo-group-name' }, group.title),
                        h('span', { className: 'po-todo-group-hint' }, group.hint),
                        group.project
                          ? h(
                              'button',
                              { className: 'po-open', onClick: () => reveal(group.project.name, '') },
                              '打开文件夹',
                            )
                          : null,
                      ),
                      group.rows.length === 0
                        ? h(
                            'div',
                            { className: 'po-todo-empty' },
                            group.project && group.project.stats && group.project.stats.total === 0
                              ? '清单已经建好，在下面加第一条 —— 比如「背 20 个单词 @2026-12-01 !mid #口语」'
                              : '这个筛选下没有待办',
                          )
                        : group.rows.map((row) =>
                            h(TodoRow, {
                              key: `${row.project}:${group.key}:${row.item.line}`,
                              project: row.project,
                              item: row.item,
                              today: todayText,
                              busy: todoBusy === `${row.project}:${row.item.line}`,
                              editing: editingKey === `${row.project}:${row.item.line}`,
                              draft: editDraft,
                              onChange: changeEdit,
                              onSave: () => saveEdit(row.project, row.item),
                              onCancel: cancelEdit,
                              onEdit: (item) => startEdit(row.project, item),
                              onToggle: (item) =>
                                applyTodos({ op: 'toggle', project: row.project, line: item.line, expectTitle: item.title }),
                              onRemove: (item) =>
                                applyTodos(
                                  { op: 'remove', project: row.project, line: item.line, expectTitle: item.title },
                                  '已删除这条待办',
                                ),
                              onReveal: reveal,
                            }),
                          ),
                      group.project && group.project.hasList ? todoAddRow(group.project.name) : null,
                    ),
                  ),
            missingLists.length
              ? h(
                  'div',
                  { className: 'po-sec', style: { marginTop: 18 } },
                  h('div', { className: 'po-sec-title' }, `还没有待办清单的项目 ${missingLists.length}`),
                  h('div', { className: 'po-sec-hint' }, '点项目名就在它目录里建一个 TODO.md，然后就能在下面加待办'),
                  h(
                    'div',
                    { className: 'po-chips', style: { marginTop: 8 } },
                    missingLists.map((project) =>
                      h(
                        'button',
                        {
                          key: project.name,
                          className: 'po-chip',
                          onClick: () => createList(project.name),
                        },
                        `＋ ${project.name}`,
                      ),
                    ),
                  ),
                )
              : null,
          ]

      const todoPage = h(
        'div',
        { className: 'po-home' },
        h(
          'div',
          { className: 'po-sec' },
          h('div', { className: 'po-sec-title' }, '待办总览'),
          h(
            'div',
            { className: 'po-sec-hint' },
            `${todoTotals.open} 项未完成 · ${todoTotals.overdue} 项逾期 · ${todoTotals.week} 项本周到期 · ${
              todoTotals.done
            } 项已完成 · ${todoTotals.lists} 个项目有清单`,
          ),
        ),
        todoBody,
        todoError ? h('div', { className: 'po-error' }, `待办读取失败：${todoError}`) : null,
      )

      const headerSub =
        mode === 'todos'
          ? `${todoTotals.open} 项未完成 · ${todoTotals.overdue} 项逾期 · ${todoTotals.lists} 个项目有清单${
              todos && todos.generatedAt ? ` · 读取于 ${formatTime(todos.generatedAt)}` : ''
            }`
          : loading && !data
            ? '正在扫描资料目录…'
            : `${root} · ${totals.projects} 个项目 · ${totals.files} 个文件 · ${formatBytes(totals.bytes)}${
                data && data.generatedAt ? ` · 扫描于 ${formatTime(data.generatedAt)}` : ''
              }`

      const modeSwitch = h(
        'div',
        { className: 'po-switch' },
        h(
          'button',
          {
            className: `po-switch-item${mode === 'files' ? ' po-switch-on' : ''}`,
            onClick: () => {
              setMode('files')
              setQuery('')
            },
          },
          '资料',
        ),
        h(
          'button',
          {
            className: `po-switch-item${mode === 'todos' ? ' po-switch-on' : ''}`,
            onClick: () => {
              setMode('todos')
              setQuery('')
            },
          },
          '待办',
        ),
      )

      const header = h(
        'div',
        { className: 'po-header' },
        h(
          'div',
          { className: 'po-headtext' },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            mode === 'files' && view === 'project'
              ? h(
                  'button',
                  {
                    className: 'po-back',
                    onClick: () => {
                      setView('home')
                      setQuery('')
                    },
                  },
                  '‹ 返回总览',
                )
              : null,
            h(
              'div',
              { className: 'po-title' },
              mode === 'todos' ? '待办总览' : view === 'project' && current ? current.name : '项目资料总览',
            ),
          ),
          h(
            'div',
            { className: 'po-sub' },
            mode === 'files' && view === 'project' && current ? current.path || root : headerSub,
          ),
        ),
        h(
          'div',
          { className: 'po-actions' },
          modeSwitch,
          h(
              'button',
              {
                className: 'po-btn',
                onClick: cycleTheme,
                title: '切换配色方案（雾蓝 / 暖陶 / 墨青 / 极简）',
              },
              '配色 · ' + themeLabel,
            ),
          mode === 'files'
            ? h('input', {
                className: 'po-search',
                type: 'search',
                placeholder: '搜索所有项目的文件…',
                value: query,
                onChange: (event) => {
                  setQuery(event.target.value)
                  if (event.target.value.trim()) setView('home')
                },
              })
            : null,
          mode === 'files'
            ? h(
                'button',
                {
                  className: 'po-btn',
                  onClick: toggleDensity,
                  title: '切换卡片密度',
                },
                density === 'compact' ? '舒适视图' : '紧凑视图',
              )
            : null,
          h(
            'button',
            {
              className: 'po-btn',
              onClick: () => {
                if (mode === 'todos') loadTodos()
                else load(true)
              },
              disabled: mode === 'todos' ? todoLoading : loading,
              title: mode === 'todos' ? '重新读取待办' : '重新扫描资料目录',
            },
            (mode === 'todos' ? todoLoading : loading) ? h('span', { className: 'po-spin' }) : null,
            '刷新',
          ),
        ),
      )

      let body = null

      if (mode === 'todos') {
        body = todoPage
      } else if (error && !data) {
        body = h(
          'div',
          { className: 'po-error' },
          `读取失败：${error}`,
          h(
            'div',
            { style: { marginTop: 10 } },
            h('button', { className: 'po-btn', onClick: () => load(true) }, '重试'),
          ),
        )
      } else if (!data && loading) {
        body = h('div', { className: 'po-loading' }, h('span', { className: 'po-spin' }), '正在扫描资料目录…')
      } else if (trimmedQuery) {
        body = h(
          'div',
          { className: 'po-home' },
          h(
            'div',
            { className: 'po-sec' },
            h('div', { className: 'po-sec-title' }, `搜索“${query.trim()}”`),
            h(
              'div',
              { className: 'po-sec-hint' },
              `${searchRows.length} 个命中${searchRows.length > SEARCH_LIMIT ? `，先显示前 ${SEARCH_LIMIT} 个` : ''}`,
            ),
          ),
          searchGroups.length === 0
            ? h('div', { className: 'po-empty' }, '没有匹配的文件')
            : searchGroups.map(([name, rows]) =>
                h(
                  'div',
                  { key: name, style: { marginBottom: 18 } },
                  h(
                    'div',
                    { className: 'po-sec' },
                    h('div', { className: 'po-sec-title' }, name),
                    h('button', { className: 'po-open', onClick: () => openProject(name) }, '打开项目 ›'),
                    h('div', { className: 'po-sec-hint' }, `${rows.length} 个命中`),
                  ),
                  h(
                    'div',
                    { className: 'po-table' },
                    rows.map((row) =>
                      h(
                        'div',
                        { className: 'po-row', key: `${name}/${row.rel}` },
                        h('span', { className: 'po-badge' }, (row.ext || 'file').slice(0, 5)),
                        h(
                          'div',
                          { className: 'po-file' },
                          h('div', { className: 'po-file-name' }, splitRel(row.rel).name),
                          h('div', { className: 'po-file-dir' }, splitRel(row.rel).dir || name),
                        ),
                        h('div', { className: 'po-meta po-col-size' }, formatBytes(row.size)),
                        h('div', { className: 'po-meta po-col-time' }, formatTime(row.mtime)),
                        h(
                          'button',
                          { className: 'po-open', onClick: () => reveal(name, row.rel) },
                          '定位',
                        ),
                      ),
                    ),
                  ),
                ),
              ),
        )
      } else if (view === 'home') {
        body = h(
          'div',
          { className: 'po-home' },
          recentFiles.length
            ? h(
                'div',
                { className: 'po-sec' },
                h('div', { className: 'po-sec-title' }, '最近改动'),
                h('div', { className: 'po-sec-hint' }, '点一下定位到文件'),
              )
            : null,
          recentFiles.length
            ? h(
                'div',
                { className: 'po-recent' },
                recentFiles.map((file) =>
                  h(
                    'button',
                    {
                      key: `${file.project}/${file.rel}`,
                      className: 'po-recent-item',
                      onClick: () => reveal(file.project, file.rel),
                      title: `${file.project}/${file.rel}`,
                    },
                    h('span', { className: 'po-recent-name' }, splitRel(file.rel).name),
                    h('span', { className: 'po-recent-meta' }, `${file.project} · ${formatTime(file.mtime)}`),
                  ),
                ),
              )
            : null,
          h(
            'div',
            { className: 'po-sec' },
            h('div', { className: 'po-sec-title' }, `全部项目 ${projects.length}`),
            h(
              'div',
              { className: 'po-chips', style: { marginLeft: 'auto' } },
              [
                ['recent', '最近改动'],
                ['name', '名称'],
                ['size', '体积'],
                ['files', '文件数'],
              ].map(([key, label]) =>
                h(
                  'button',
                  {
                    key,
                    className: `po-chip${homeSort === key ? ' po-chip-on' : ''}`,
                    onClick: () => setHomeSort(key),
                  },
                  label,
                ),
              ),
            ),
          ),
          h(
            'div',
            { className: density === 'compact' ? 'po-grid po-grid-compact' : 'po-grid' },
            homeProjects.map((project) =>
              h(ProjectCard, {
                key: project.name,
                project,
                onOpen: (name) => openProject(name),
                onReveal: reveal,
              }),
            ),
          ),
        )
      } else {
        // —— 项目详情
        body = h(
          'div',
          { className: 'po-detail' },
          h(
            'div',
            { className: 'po-side' },
            projects.map((project) =>
              h(
                'button',
                {
                  key: project.name,
                  className: `po-side-item${project.name === selected ? ' po-side-item-on' : ''}`,
                  onClick: () => {
                    setSelected(project.name)
                    setKind('all')
                  },
                  title: project.path || project.name,
                },
                h('span', { className: 'po-side-name' }, project.name),
                h('span', { className: 'po-side-count' }, String(project.fileCount)),
              ),
            ),
          ),
          h(
            'div',
            { className: 'po-main' },
            current
              ? h(
                  'div',
                  null,
                  h(
                    'div',
                    { className: 'po-toolbar' },
                    h(
                      'div',
                      { className: 'po-chips' },
                      h(
                        'button',
                        {
                          className: `po-chip${kind === 'all' ? ' po-chip-on' : ''}`,
                          onClick: () => setKind('all'),
                        },
                        '全部',
                        h('b', null, String(current.fileCount)),
                      ),
                      KIND_ORDER.filter((key) => currentKinds[key] > 0).map((key) =>
                        h(
                          'button',
                          {
                            key,
                            className: `po-chip${kind === key ? ' po-chip-on' : ''}`,
                            onClick: () => setKind(key),
                          },
                          h('i', {
                            style: {
                              width: 6,
                              height: 6,
                              borderRadius: 2,
                              display: 'inline-block',
                              background: KIND_COLOR[key],
                            },
                          }),
                          KIND_LABEL[key],
                          h('b', null, String(currentKinds[key])),
                        ),
                      ),
                    ),
                    h(
                      'div',
                      { className: 'po-toolbar-right' },
                      h(
                        'div',
                        { className: 'po-chips' },
                        [
                          ['recent', '最近'],
                          ['name', '名称'],
                          ['size', '体积'],
                        ].map(([key, label]) =>
                          h(
                            'button',
                            {
                              key,
                              className: `po-chip${fileSort === key ? ' po-chip-on' : ''}`,
                              onClick: () => setFileSort(key),
                            },
                            label,
                          ),
                        ),
                      ),
                      h(
                        'button',
                        { className: 'po-btn', onClick: () => reveal(selected, '') },
                        '打开文件夹',
                      ),
                      h(
                        'button',
                        { className: 'po-btn', onClick: () => copyPath(current.path || '') },
                        '复制路径',
                      ),
                    ),
                  ),
                  h(
                    'div',
                    { className: 'po-meta', style: { marginBottom: 10 } },
                    `${current.fileCount} 个文件 · ${formatBytes(current.bytes)} · ${current.dirCount} 个子文件夹 · 更新于 ${formatTime(current.newest)}`,
                  ),
                  detailRows.length === 0
                    ? h('div', { className: 'po-empty' }, '该分类下没有文件')
                    : h(
                        'div',
                        { className: 'po-table' },
                        detailRows.slice(0, limit).map((row) =>
                          h(
                            'div',
                            { className: 'po-row', key: row.rel },
                            h('span', { className: 'po-badge' }, (row.ext || 'file').slice(0, 5)),
                            h(
                              'div',
                              { className: 'po-file' },
                              h('div', { className: 'po-file-name', title: row.rel }, splitRel(row.rel).name),
                              splitRel(row.rel).dir
                                ? h('div', { className: 'po-file-dir' }, splitRel(row.rel).dir)
                                : null,
                            ),
                            h('div', { className: 'po-meta po-col-size' }, formatBytes(row.size)),
                            h('div', { className: 'po-meta po-col-time' }, formatTime(row.mtime)),
                            h('button', { className: 'po-open', onClick: () => reveal(selected, row.rel) }, '定位'),
                          ),
                        ),
                      ),
                  detailRows.length > limit
                    ? h(
                        'div',
                        { style: { marginTop: 12, textAlign: 'center' } },
                        h(
                          'button',
                          { className: 'po-btn', onClick: () => setLimit(limit + PAGE_STEP) },
                          `显示更多（还有 ${detailRows.length - limit} 个）`,
                        ),
                      )
                    : null,
                )
              : h('div', { className: 'po-empty' }, '选择左侧的一个项目'),
          ),
        )
      }

      const isDetail = mode === 'files' && view === 'project' && !trimmedQuery && !!data && !error

      return h(
        'div',
        { className: 'po-root', 'data-theme': theme },
        h('style', { key: 'style' }, CSS),
        header,
        isDetail ? body : h('div', { className: 'po-scroll' }, body),
        toast ? h('div', { className: 'po-toast' }, toast) : null,
      )
    }

    // ── 注册 ────────────────────────────────────────────────────────────────
    const module = { exports: {} }
    module.exports.inject = ['slots']
    module.exports.apply = (ctx) => {
      const slots = ctx.slots || (typeof ctx.get === 'function' ? ctx.get('slots') : null)
      if (!slots || typeof slots.register !== 'function') return
      let registered = false
      const register = () => {
        if (registered) return
        registered = true
        ctx.effect(() =>
          slots.register(
            { name: 'sidebar.panellist', id: PANEL_ID, order: 2, label: () => '项目资料' },
            (owner) =>
              h(PanelIcon, {
                size: owner && typeof owner.size === 'number' && owner.size > 0 ? owner.size : 16,
                active: !!(owner && owner.active === true),
              }),
          ),
        )
        ctx.effect(() => slots.register({ name: 'main', key: PANEL_ID }, () => h(Panel, null)))
      }
      if (typeof slots.inject === 'function') slots.inject('sidebar.panellist', register)
      else register()
    }

    return module.exports
  },
})
