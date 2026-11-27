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
    const SEARCH_LIMIT = 400
    const PAGE_STEP = 200
    const RECENT_COUNT = 8
    const MINI_LIST_MAX = 60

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
      doc: 'var(--dsw-alias-brand-primary)',
      image: 'var(--dsw-alias-state-success-primary)',
      pdf: 'var(--dsw-alias-state-error-primary)',
      sheet: 'var(--dsw-alias-state-warn-primary)',
      slide: 'color-mix(in srgb, var(--dsw-alias-state-warn-primary) 55%, var(--dsw-alias-brand-primary))',
      code: 'var(--dsw-alias-state-idle-primary)',
      media: 'color-mix(in srgb, var(--dsw-alias-brand-primary) 50%, var(--dsw-alias-state-success-primary))',
      archive: 'color-mix(in srgb, var(--dsw-alias-label-secondary) 85%, transparent)',
      other: 'color-mix(in srgb, var(--dsw-alias-label-secondary) 45%, transparent)',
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
  --po-glass: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 74%, transparent);
  --po-glass-2: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 62%, transparent);
  --po-glass-line: color-mix(in srgb, var(--dsw-alias-border-l1) 72%, transparent);
  --po-glass-hi: color-mix(in srgb, white 20%, transparent);
  --po-shadow: 0 16px 36px -24px rgba(0, 0, 0, .55), 0 2px 8px -4px rgba(0, 0, 0, .28);
  --po-shadow-hover: 0 22px 48px -24px color-mix(in srgb, var(--dsw-alias-brand-primary) 40%, rgba(0, 0, 0, .55)), 0 4px 12px -5px rgba(0, 0, 0, .32);
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background:
    radial-gradient(1150px 620px at 6% -20%, color-mix(in srgb, var(--dsw-alias-brand-primary) 34%, transparent), transparent 62%),
    radial-gradient(900px 540px at 98% -8%, color-mix(in srgb, var(--dsw-alias-brand-primary) 20%, transparent), transparent 60%),
    radial-gradient(860px 520px at 52% 122%, color-mix(in srgb, var(--dsw-alias-state-success-primary) 16%, transparent), transparent 64%),
    linear-gradient(
      158deg,
      color-mix(in srgb, var(--dsw-alias-bg-base) 76%, var(--dsw-alias-brand-primary)) 0%,
      color-mix(in srgb, var(--dsw-alias-bg-base) 90%, var(--dsw-alias-brand-primary)) 46%,
      color-mix(in srgb, var(--dsw-alias-bg-base) 80%, var(--dsw-alias-brand-primary)) 100%
    );
  color: var(--dsw-alias-label-primary);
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
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 52%, transparent);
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
  background: linear-gradient(90deg, var(--dsw-alias-brand-primary), transparent 72%);
  opacity: .8;
  pointer-events: none;
  z-index: 1;
}
.po-headtext { flex: 1; min-width: 0; }
.po-title { font-size: 15px; font-weight: 600; letter-spacing: .2px; }
.po-sub {
  margin-top: 3px;
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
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
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  outline: none;
  transition: border-color .15s ease, box-shadow .15s ease;
}
.po-search:focus {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 65%, transparent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent);
}
.po-btn {
  padding: 6px 13px;
  border-radius: 999px;
  border: 1px solid var(--po-glass-line);
  background: var(--po-glass);
  backdrop-filter: blur(10px) saturate(140%);
  -webkit-backdrop-filter: blur(10px) saturate(140%);
  box-shadow: inset 0 1px 0 var(--po-glass-hi);
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color .15s ease, background .15s ease, transform .15s ease;
}
.po-btn:hover {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, transparent);
  background: var(--po-glass-2);
  transform: translateY(-1px);
}
.po-btn:disabled { opacity: .5; cursor: default; }
.po-btn-primary {
  border-color: transparent;
  background: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-bg-base);
}
.po-btn-primary:hover { filter: brightness(1.08); background: var(--dsw-alias-brand-primary); }
.po-back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px 3px 4px;
  border-radius: 7px;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  cursor: pointer;
}
.po-back:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.po-scroll { flex: 1; min-height: 0; overflow: auto; }
.po-home { padding: 16px 18px 28px; }
.po-sec { display: flex; align-items: baseline; gap: 8px; margin: 2px 0 10px; }
.po-sec-title { font-size: 12px; font-weight: 600; color: var(--dsw-alias-label-secondary); letter-spacing: .4px; }
.po-sec-hint { font-size: 11px; color: var(--dsw-alias-label-secondary); opacity: .8; }
.po-recent { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 6px; margin-bottom: 18px; }
.po-recent-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 168px;
  max-width: 200px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  cursor: pointer;
  text-align: left;
}
.po-recent-item:hover { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 42%, transparent); background: var(--po-glass-2); transform: translateY(-1px); }
.po-recent-name { font-size: 12px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.po-recent-meta { font-size: 10.5px; color: var(--dsw-alias-label-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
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
.po-card::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: radial-gradient(
    260px circle at var(--po-mx, 18%) var(--po-my, -10%),
    color-mix(in srgb, white 15%, transparent),
    transparent 58%
  );
  opacity: 0;
  transition: opacity .24s ease;
  pointer-events: none;
}
.po-card:hover {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 52%, transparent);
  box-shadow: var(--po-shadow-hover), inset 0 1px 0 var(--po-glass-hi);
  transform: translateY(-2px);
}
.po-card:hover::after { opacity: 1; }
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
.po-card-meta { font-size: 11px; color: var(--dsw-alias-label-secondary); margin-top: 3px; }
.po-bar { display: flex; height: 6px; border-radius: 999px; overflow: hidden; background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 80%, transparent); box-shadow: inset 0 1px 2px rgba(0,0,0,.18); }
.po-bar-seg { height: 100%; }
.po-dots { display: flex; flex-wrap: wrap; gap: 8px; font-size: 10.5px; color: var(--dsw-alias-label-secondary); }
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
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 68%, transparent);
  border: 1px solid color-mix(in srgb, var(--dsw-alias-border-l1) 78%, transparent);
  box-shadow: inset 0 1px 0 color-mix(in srgb, white 10%, transparent);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  transition: border-color .16s ease, transform .16s ease;
}
.po-mosaic-hero .po-tile { aspect-ratio: auto; }
.po-tile:hover { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 50%, transparent); transform: translateY(-1px); }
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
  color: var(--dsw-alias-label-primary);
  background: linear-gradient(to top, var(--dsw-alias-bg-overlay), transparent);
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
  color: var(--dsw-alias-label-secondary);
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
  color: var(--dsw-alias-label-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.po-tile-more {
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: var(--dsw-alias-label-secondary);
  gap: 2px;
}
.po-card-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.po-card-foot .po-meta { font-size: 10.5px; color: var(--dsw-alias-label-secondary); }
.po-mini { display: flex; flex-direction: column; gap: 5px; border-top: 1px solid var(--dsw-alias-border-l1); padding-top: 8px; }
.po-mini-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 10.5px;
  letter-spacing: .3px;
  color: var(--dsw-alias-label-secondary);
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
  background: var(--dsw-alias-border-l2);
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
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent);
}
.po-mini-dot { width: 5px; height: 5px; border-radius: 50%; flex: none; }
.po-mini-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-primary);
}
.po-mini-dir {
  flex: none;
  max-width: 45%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 10px;
  color: var(--dsw-alias-label-secondary);
  opacity: .85;
}
.po-open {
  border: 0;
  background: transparent;
  color: var(--dsw-alias-brand-primary);
  font-size: 11.5px;
  cursor: pointer;
  padding: 2px 4px;
  border-radius: 6px;
  white-space: nowrap;
}
.po-open:hover { background: var(--dsw-alias-bg-layer-2); }
.po-chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.po-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  cursor: pointer;
}
.po-chip:hover { border-color: var(--dsw-alias-border-l2); color: var(--dsw-alias-label-primary); }
.po-chip-on {
  border-color: transparent;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  font-weight: 600;
}
.po-chip b { font-weight: 500; opacity: .75; }
.po-detail { display: flex; flex: 1; min-height: 0; }
.po-side {
  width: 262px;
  flex: none;
  border-right: 1px solid var(--po-glass-line);
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 38%, transparent);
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
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  cursor: pointer;
  text-align: left;
  transition: background .14s ease;
}
.po-side-item:hover { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 13%, transparent); }
.po-side-item-on {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 20%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-brand-primary) 34%, transparent);
  font-weight: 600;
}
.po-side-name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.po-side-count { font-size: 10.5px; color: var(--dsw-alias-label-secondary); }
.po-main { flex: 1; min-width: 0; overflow: auto; padding: 16px 18px 28px; }
.po-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.po-toolbar-right { margin-left: auto; display: flex; gap: 8px; }
.po-table { border-top: 1px solid var(--dsw-alias-border-l1); }
.po-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 6px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.po-row:hover { background: var(--dsw-alias-bg-layer-1); }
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
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
}
.po-file { flex: 1; min-width: 0; }
.po-file-name { font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.po-file-dir { font-size: 10.5px; color: var(--dsw-alias-label-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.po-meta { font-size: 10.5px; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.po-col-size { width: 72px; text-align: right; }
.po-col-time { width: 96px; text-align: right; }
.po-empty, .po-error, .po-loading {
  padding: 40px 12px;
  text-align: center;
  color: var(--dsw-alias-label-secondary);
  font-size: 12.5px;
}
.po-error { color: var(--dsw-alias-state-error-primary); }
.po-toast {
  position: absolute;
  left: 50%;
  bottom: 14px;
  transform: translateX(-50%);
  padding: 6px 14px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-overlay);
  border: 1px solid var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  pointer-events: none;
  z-index: 5;
}
.po-spin {
  display: inline-block;
  width: 12px; height: 12px;
  border-radius: 50%;
  border: 2px solid var(--dsw-alias-border-l2);
  border-top-color: var(--dsw-alias-brand-primary);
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
  .po-card { background: var(--dsw-alias-bg-layer-1); }
  .po-header { background: var(--dsw-alias-bg-base); }
  .po-search, .po-btn { background: var(--dsw-alias-bg-layer-1); }
}
@media (prefers-reduced-motion: reduce) {
  .po-card, .po-tile, .po-tile-img, .po-btn { transition: none; }
  .po-card:hover, .po-tile:hover { transform: none; }
  .po-tile:hover .po-tile-img { transform: none; }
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
          onMouseMove: (event) => {
            const node = event.currentTarget
            const rect = node.getBoundingClientRect()
            node.style.setProperty('--po-mx', `${event.clientX - rect.left}px`)
            node.style.setProperty('--po-my', `${event.clientY - rect.top}px`)
          },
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

      const headerSub =
        loading && !data
          ? '正在扫描资料目录…'
          : `${root} · ${totals.projects} 个项目 · ${totals.files} 个文件 · ${formatBytes(totals.bytes)}${
              data && data.generatedAt ? ` · 扫描于 ${formatTime(data.generatedAt)}` : ''
            }`

      const header = h(
        'div',
        { className: 'po-header' },
        h(
          'div',
          { className: 'po-headtext' },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            view === 'project'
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
            h('div', { className: 'po-title' }, view === 'project' && current ? current.name : '项目资料总览'),
          ),
          h('div', { className: 'po-sub' }, view === 'project' && current ? current.path || root : headerSub),
        ),
        h(
          'div',
          { className: 'po-actions' },
          h('input', {
            className: 'po-search',
            type: 'search',
            placeholder: '搜索所有项目的文件…',
            value: query,
            onChange: (event) => {
              setQuery(event.target.value)
              if (event.target.value.trim()) setView('home')
            },
          }),
          h(
            'button',
            {
              className: 'po-btn',
              onClick: toggleDensity,
              title: '切换卡片密度',
            },
            density === 'compact' ? '舒适视图' : '紧凑视图',
          ),
          h(
            'button',
            {
              className: 'po-btn',
              onClick: () => load(true),
              disabled: loading,
              title: '重新扫描资料目录',
            },
            loading ? h('span', { className: 'po-spin' }) : null,
            '刷新',
          ),
        ),
      )

      let body = null

      if (error && !data) {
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

      const isDetail = view === 'project' && !trimmedQuery && !!data && !error

      return h(
        'div',
        { className: 'po-root' },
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
