/**
 * dsh-project-overview — host half.
 *
 * Scans the资料 root directory (one sub-directory per project) and serves the
 * file inventory to the client half over the trusted /api connection channel.
 *
 *  - GET  /api/project-overview/tree?refresh=1   → 项目 + 文件清单
 *  - POST /api/project-overview/reveal           → 在资源管理器中定位文件
 */
import { readdir, stat, realpath, open, readFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import path from 'node:path'

const TREE_PATH = '/api/project-overview/tree'
const REVEAL_PATH = '/api/project-overview/reveal'
const THUMB_PATH = '/api/project-overview/thumb'

/** 可交给浏览器直接渲染的图片类型 → MIME。 */
const IMAGE_MIME = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
  avif: 'image/avif',
  ico: 'image/x-icon',
}

/** 缩略图单文件上限，超过就只显示占位卡片。 */
const THUMB_MAX_BYTES = 12 * 1024 * 1024

/** 卡片预览里优先展示的类型。 */
const DOC_EXTS = new Set(['md', 'markdown', 'txt', 'docx', 'doc', 'rtf'])
/** 只有纯文本类才能安全读头部猜标题；docx/doc/rtf 是二进制，读了只会得到乱码。 */
const TEXT_EXTS = new Set(['md', 'markdown', 'txt', 'rst', 'org'])
const SHEET_EXTS = new Set(['xlsx', 'xls', 'csv', 'xlsm', 'ods', 'tsv'])
const SLIDE_EXTS = new Set(['pptx', 'ppt', 'key', 'odp'])
const CODE_EXTS = new Set([
  'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'py', 'r', 'm', 'ipynb', 'json', 'yml', 'yaml',
  'toml', 'ini', 'html', 'css', 'scss', 'sh', 'ps1', 'bat', 'sql', 'java', 'c', 'cc', 'cpp',
  'h', 'hpp', 'go', 'rs', 'lua', 'tex', 'bib',
])
const MEDIA_EXTS = new Set(['mp4', 'mov', 'avi', 'mkv', 'webm', 'mp3', 'wav', 'm4a', 'flac', 'ogg', 'aac'])
const ARCHIVE_EXTS = new Set(['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'tgz'])

/** 默认资料根目录：一个子文件夹 = 一个项目。安装时请通过 config.root 覆盖。 */
const DEFAULT_ROOT = 'D:\\Projects'

/** 本机私有配置：插件目录下的 .po-root（已被 .gitignore 忽略），内容是一行真实路径。 */
const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url))
function localRootHint() {
  try {
    const value = readFileSync(path.join(MODULE_DIR, '.po-root'), 'utf8').trim()
    return value || ''
  } catch {
    return ''
  }
}

/** 目录层面的噪声：临时备份目录（形如 *acl-recovery*）、工具缓存。 */
const NOISE_DIR_RE =
  /(^|[-_ ])acl[-_]?recovery([-_ ]|$)|^_?dsh[-_]?acl[-_]?recovery|^_?acl[-_]?reports?([-_ ]|$)|^_?acl[-_]?backups?([-_ ]|$)/i

const IGNORED_NAMES = new Set([
  '.git',
  '.svn',
  '.hg',
  '.obsidian',
  '.trash',
  '.venv',
  'venv',
  'node_modules',
  '__pycache__',
  '.idea',
  '.vscode',
  '$recycle.bin',
  'system volume information',
  'thumbs.db',
  'desktop.ini',
  '.ds_store',
])

const DEFAULTS = {
  maxFilesPerProject: 20000,
  cacheTtlMs: 30000,
  hideEmpty: true,
  maxDepth: 12,
  highlightCount: 6,
}

/** 读取插件配置里的根目录（缺省用 DEFAULT_ROOT）。 */
function resolveOptions(config) {
  const rawRoot =
    config && typeof config.root === 'string' && config.root.trim()
      ? config.root.trim()
      : localRootHint() || DEFAULT_ROOT
  let maxFilesPerProject = DEFAULTS.maxFilesPerProject
  let cacheTtlMs = DEFAULTS.cacheTtlMs
  let hideEmpty = DEFAULTS.hideEmpty
  let highlightCount = DEFAULTS.highlightCount
  if (config) {
    if (typeof config.maxFilesPerProject === 'number' && config.maxFilesPerProject > 0) {
      maxFilesPerProject = Math.min(200000, Math.floor(config.maxFilesPerProject))
    }
    if (typeof config.cacheTtlMs === 'number' && config.cacheTtlMs >= 0) {
      cacheTtlMs = Math.min(600000, Math.floor(config.cacheTtlMs))
    }
    if (config.hideEmpty === false) hideEmpty = false
    if (typeof config.highlightCount === 'number' && config.highlightCount >= 0) {
      highlightCount = Math.min(12, Math.floor(config.highlightCount))
    }
  }
  return {
    root: path.normalize(rawRoot),
    maxFilesPerProject,
    cacheTtlMs,
    hideEmpty,
    maxDepth: DEFAULTS.maxDepth,
    highlightCount,
  }
}

function shouldIgnore(name, isDir) {
  if (!name) return true
  const lower = name.toLowerCase()
  if (IGNORED_NAMES.has(lower)) return true
  if (isDir) {
    if (name.startsWith('.')) return true
    if (NOISE_DIR_RE.test(name)) return true
  }
  return false
}

function extOf(name) {
  const idx = name.lastIndexOf('.')
  if (idx <= 0 || idx === name.length - 1) return ''
  return name.slice(idx + 1).toLowerCase()
}

/**
 * 从 Markdown / 纯文本里猜一个标题：首个 `# 标题`、或首个非空行。
 * 只读文件头部 8 KB，读不到就返回空串。
 */
async function readDocTitle(fullPath) {
  let handle = null
  try {
    handle = await open(fullPath, 'r')
    const buffer = Buffer.allocUnsafe(8192)
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0)
    if (bytesRead <= 0) return ''
    let text = buffer.subarray(0, bytesRead).toString('utf8')
    text = text.replace(/^\uFEFF/, '')
    if (/^---\r?\n/.test(text)) {
      const end = text.indexOf('\n---', 3)
      if (end > 0) text = text.slice(end + 4)
    }
    const lines = text.split(/\r?\n/)
    for (const rawLine of lines) {
      const line = rawLine.trim()
      if (!line) continue
      if (/^[-*_]{3,}$/.test(line)) continue
      if (/^\|/.test(line)) continue
      if (/^```/.test(line)) continue
      const plain = line
        .replace(/^#{1,6}\s*/, '')
        .replace(/^>\s*/, '')
        .replace(/^[-*+]\s+/, '')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/[*_`~]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
      if (!plain) continue
      return plain.length > 90 ? `${plain.slice(0, 88)}…` : plain
    }
    return ''
  } catch {
    return ''
  } finally {
    if (handle) {
      try {
        await handle.close()
      } catch {
        /* ignore */
      }
    }
  }
}

function bucketOf(ext) {
  if (IMAGE_MIME[ext] || ext === 'svg') return 'image'
  if (DOC_EXTS.has(ext)) return 'doc'
  if (ext === 'pdf') return 'pdf'
  if (SHEET_EXTS.has(ext)) return 'sheet'
  if (SLIDE_EXTS.has(ext)) return 'slide'
  if (CODE_EXTS.has(ext)) return 'code'
  if (MEDIA_EXTS.has(ext)) return 'media'
  if (ARCHIVE_EXTS.has(ext)) return 'archive'
  return 'other'
}

/**
 * 卡片预览用的亮点文件：图片 / 文档 / PDF / 表格 / 代码各取最近的几个，
 * 轮流填满 limit 个名额，保证每种类型都有机会露脸。
 * 缓存文件、数据库、`_tools`/`_data` 这类工具目录不参与——它们不代表项目内容。
 */
const JUNK_EXT = new Set(['db', 'sqlite', 'sqlite3', 'log', 'tmp', 'bak', 'pid', 'lock', 'pyc', 'map'])

function isJunkHighlight(rel, ext) {
  if (JUNK_EXT.has(ext)) return true
  const parts = rel.split('/')
  for (const part of parts) {
    if (part.startsWith('_') || part.startsWith('.')) return true
    if (/^(node_modules|__pycache__|site-packages|dist|build|cache|code cache|gpucache)$/i.test(part)) return true
  }
  return false
}

function pickHighlightCandidates(files, limit) {
  const meaningful = files.filter((file) => !isJunkHighlight(file[0], file[3]))
  const pool = meaningful.length > 0 ? meaningful : files
  const buckets = { image: [], doc: [], pdf: [], sheet: [], slide: [], code: [], media: [], other: [] }
  for (const file of pool) {
    const bucket = buckets[bucketOf(file[3])]
    if (bucket) bucket.push(file)
  }
  for (const key of Object.keys(buckets)) {
    buckets[key].sort((a, b) => b[2] - a[2])
  }
  const order = ['image', 'doc', 'pdf', 'sheet', 'code', 'slide', 'media', 'other']
  const picked = []
  let round = 0
  while (picked.length < limit) {
    let advanced = false
    for (const key of order) {
      if (picked.length >= limit) break
      const bucket = buckets[key]
      if (!bucket || round >= bucket.length) continue
      picked.push(bucket[round])
      advanced = true
    }
    if (!advanced) break
    round += 1
  }
  return picked
}

/** 有限并发映射，避免一次性打开上千个目录句柄。 */
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length)
  let cursor = 0
  const workerCount = Math.max(1, Math.min(limit, items.length))
  const workers = []
  for (let w = 0; w < workerCount; w += 1) {
    workers.push(
      (async () => {
        for (;;) {
          const index = cursor
          cursor += 1
          if (index >= items.length) return
          out[index] = await fn(items[index], index)
        }
      })(),
    )
  }
  await Promise.all(workers)
  return out
}

/**
 * 递归收集一个项目的文件。
 * 返回的 files 用紧凑四元组 [相对路径, 字节数, 修改时间(ms), 扩展名]，
 * 7 千多文件一次传完也只有几百 KB。
 */
async function scanProject(projectDir, name, opts) {
  const files = []
  let dirCount = 0
  let bytes = 0
  let newest = 0
  let truncated = false

  const stack = [{ dir: projectDir, rel: '', depth: 0 }]
  while (stack.length > 0) {
    const current = stack.pop()
    let entries
    try {
      entries = await readdir(current.dir, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      const entryName = entry.name
      const isDir = entry.isDirectory()
      if (shouldIgnore(entryName, isDir)) continue
      const rel = current.rel ? `${current.rel}/${entryName}` : entryName
      if (isDir) {
        dirCount += 1
        if (current.depth + 1 <= opts.maxDepth) {
          stack.push({ dir: path.join(current.dir, entryName), rel, depth: current.depth + 1 })
        }
        continue
      }
      if (!entry.isFile()) continue
      if (files.length >= opts.maxFilesPerProject) {
        truncated = true
        continue
      }
      const full = path.join(current.dir, entryName)
      let info
      try {
        info = await stat(full)
      } catch {
        continue
      }
      if (!info.isFile()) continue
      files.push([rel, info.size, Math.round(info.mtimeMs), extOf(entryName)])
      bytes += info.size
      if (info.mtimeMs > newest) newest = info.mtimeMs
    }
  }

  files.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))

  const kinds = {}
  for (const file of files) {
    const bucket = bucketOf(file[3])
    kinds[bucket] = (kinds[bucket] || 0) + 1
  }

  const candidates = pickHighlightCandidates(files, opts.highlightCount)
  const highlights = await mapLimit(candidates, 4, async (file) => {
    const title = TEXT_EXTS.has(file[3]) ? await readDocTitle(path.join(projectDir, file[0])) : ''
    return [file[0], file[1], file[2], file[3], title]
  })

  return { name, path: projectDir, fileCount: files.length, dirCount, bytes, newest, kinds, highlights, files, truncated }
}

async function scanRoot(opts) {
  const startedAt = Date.now()
  let dirents
  try {
    dirents = await readdir(opts.root, { withFileTypes: true })
  } catch (error) {
    const reason = error && error.message ? error.message : String(error)
    throw new Error(`无法读取资料根目录 ${opts.root}：${reason}`)
  }

  const names = dirents
    .filter((entry) => entry.isDirectory() && !shouldIgnore(entry.name, true))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'))

  const projects = []
  const errors = []
  let truncated = false

  await mapLimit(names, 4, async (name) => {
    try {
      const project = await scanProject(path.join(opts.root, name), name, opts)
      if (project.truncated) truncated = true
      if (opts.hideEmpty && project.fileCount === 0) return
      projects.push(project)
    } catch (error) {
      errors.push(`${name}: ${error && error.message ? error.message : String(error)}`)
    }
  })

  projects.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))

  const totals = { projects: projects.length, files: 0, dirs: 0, bytes: 0 }
  for (const project of projects) {
    totals.files += project.fileCount
    totals.dirs += project.dirCount
    totals.bytes += project.bytes
  }

  return {
    ok: true,
    root: opts.root,
    generatedAt: Date.now(),
    durationMs: Date.now() - startedAt,
    truncated,
    errors,
    totals,
    projects,
  }
}

/** 进程内缓存：同一份扫描在 TTL 内复用，并发请求共享同一次扫描。 */
let cache = null
let cacheAt = 0
let inflight = null
let cacheKey = ''

async function getTree(opts, force) {
  const key = `${opts.root}|${opts.maxFilesPerProject}|${opts.hideEmpty}|${opts.highlightCount}`
  if (!force && cache && cacheKey === key && Date.now() - cacheAt < opts.cacheTtlMs) return cache
  if (inflight && cacheKey === key) return inflight
  cacheKey = key
  const task = scanRoot(opts).then(
    (data) => {
      cache = data
      cacheAt = Date.now()
      return data
    },
  )
  inflight = task
  const clear = () => {
    if (inflight === task) inflight = null
  }
  task.then(clear, clear)
  return task
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

async function safeRealpath(target) {
  try {
    return await realpath(target)
  } catch {
    return null
  }
}

function isInside(root, target) {
  const normalizedRoot = path.resolve(root)
  const normalizedTarget = path.resolve(target)
  const rootLower = normalizedRoot.toLowerCase()
  const targetLower = normalizedTarget.toLowerCase()
  if (targetLower === rootLower) return true
  const withSep = rootLower.endsWith(path.sep) ? rootLower : rootLower + path.sep
  return targetLower.startsWith(withSep)
}

/** 预览图：只允许资料根目录内的图片，越界或不支持的类型一律拒绝。 */
async function handleThumb(url, opts) {
  const project = url.searchParams.get('project') || ''
  const rel = url.searchParams.get('rel') || ''
  if (!project || !rel) return json({ ok: false, error: '缺少参数' }, 400)

  const ext = extOf(rel)
  const mime = IMAGE_MIME[ext]
  if (!mime) return json({ ok: false, error: '不支持的预览类型' }, 415)

  const rootReal = (await safeRealpath(opts.root)) || opts.root
  const targetReal = await safeRealpath(path.resolve(opts.root, project, rel))
  if (!targetReal) return json({ ok: false, error: '文件已不存在' }, 404)
  if (!isInside(rootReal, targetReal)) return json({ ok: false, error: '路径不在资料根目录内' }, 403)

  let info
  try {
    info = await stat(targetReal)
  } catch {
    return json({ ok: false, error: '文件已不存在' }, 404)
  }
  if (!info.isFile()) return json({ ok: false, error: '不是文件' }, 404)
  if (info.size > THUMB_MAX_BYTES) return json({ ok: false, error: '图片过大，不生成预览' }, 413)

  let bytes
  try {
    bytes = await readFile(targetReal)
  } catch (error) {
    return json({ ok: false, error: `读取失败：${error && error.message ? error.message : error}` }, 500)
  }
  return new Response(bytes, {
    status: 200,
    headers: {
      'Content-Type': mime,
      'Content-Length': String(bytes.length),
      'Cache-Control': 'private, max-age=600',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

async function handleReveal(request, opts) {
  let payload = null
  try {
    payload = await request.json()
  } catch {
    payload = null
  }
  const project = payload && typeof payload.project === 'string' ? payload.project : ''
  const rel = payload && typeof payload.rel === 'string' ? payload.rel : ''
  if (!project) return json({ ok: false, error: '缺少项目名' }, 400)

  const rootReal = (await safeRealpath(opts.root)) || opts.root
  const targetReal = await safeRealpath(path.resolve(opts.root, project, rel))
  if (!targetReal) return json({ ok: false, error: '目标已不存在，请先刷新' }, 404)
  if (!isInside(rootReal, targetReal)) return json({ ok: false, error: '路径不在资料根目录内' }, 403)

  let isDir = false
  try {
    isDir = (await stat(targetReal)).isDirectory()
  } catch {
    return json({ ok: false, error: '目标已不存在，请先刷新' }, 404)
  }

  const args = isDir ? [targetReal] : ['/select,', targetReal]
  try {
    const child = spawn('explorer.exe', args, { detached: true, stdio: 'ignore', windowsHide: true })
    child.on('error', () => {})
    child.unref()
  } catch (error) {
    return json({ ok: false, error: `无法打开资源管理器：${error && error.message ? error.message : error}` }, 500)
  }
  return json({ ok: true })
}

export function apply(ctx, config) {
  const setup = (scope) => {
    const connection = scope.get('connection')
    if (!connection || !connection.fetch || typeof connection.fetch.register !== 'function') return
    scope.effect(() =>
      connection.fetch.register({
        path: TREE_PATH,
        methods: ['GET', 'HEAD'],
        requestBody: 'buffered',
        fetch: async (request) => {
          const opts = resolveOptions(config)
          const url = new URL(request.url)
          const force = url.searchParams.get('refresh') === '1'
          try {
            const data = await getTree(opts, force)
            return json(data)
          } catch (error) {
            return json({ ok: false, error: error && error.message ? error.message : String(error) }, 500)
          }
        },
      }),
    )
    scope.effect(() =>
      connection.fetch.register({
        path: REVEAL_PATH,
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: async (request) => {
          const opts = resolveOptions(config)
          try {
            return await handleReveal(request, opts)
          } catch (error) {
            return json({ ok: false, error: error && error.message ? error.message : String(error) }, 500)
          }
        },
      }),
    )
    scope.effect(() =>
      connection.fetch.register({
        path: THUMB_PATH,
        methods: ['GET', 'HEAD'],
        requestBody: 'buffered',
        fetch: async (request) => {
          const opts = resolveOptions(config)
          try {
            return await handleThumb(new URL(request.url), opts)
          } catch (error) {
            return json({ ok: false, error: error && error.message ? error.message : String(error) }, 500)
          }
        },
      }),
    )
  }

  if (typeof ctx.inject === 'function') ctx.inject(['connection'], setup)
  else setup(ctx)
}
