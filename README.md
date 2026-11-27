# 项目资料总览 · dsh-project-overview

给 [DeepSeek Harness](https://github.com/deepseek-ai/dsh) 用的本地资料总览插件。左侧边栏多一个「项目资料」按钮，点开是一屏**卡片墙**：一张卡 = 一个资料文件夹，卡上直接露出这个项目里有什么（图片缩略、Markdown 标题、PDF、表格…），再点进去才是完整的文件清单。

适合「工作目录里放了一堆项目，各自都有 pdf / word / 图片 / markdown，时间一长就忘了哪个项目里有什么」的情况。

## 它长什么样

```
┌─ 最近改动 ─────────────────────────────────────────────┐
│ [ 会议纪要.md ] [ 预算表.xlsx ] [ 设计稿.png ] …        │
└────────────────────────────────────────────────────────┘
┌───────────────────────┐ ┌───────────────────────┐
│ ▁▁▁▁▁▁▁▁▁▁ 项目 A      │ │ ▁▁▁▁▁▁▁▁▁▁ 项目 B      │
│ 286 个文件 · 1.2 GB    │ │ 45 个文件 · 320 MB     │
│ ███████░░░░ 类型比例条  │ │ ██████████░            │
│ ┌───────┬────┬────┐   │ │ ┌────┬────┬────┐      │
│ │ 大图  │文档│PDF │   │ │ │文档│图片│表格│      │
│ │       ├────┼────┤   │ │ ├────┼────┼────┤      │
│ │       │表格│代码│   │ │ │PDF │代码│ +9 │      │
│ └───────┴────┴────┘   │ │ └────┴────┴────┘      │
│ 文件清单          滚轮  │ │ 文件清单          滚轮  │
│ ● 提案.md   02_方案/   │ │ ● 预算.xlsx  根目录    │
│ ● 报价.pdf  03_报价/   │ │ ● 图.png     04_素材/  │
└───────────────────────┘ └───────────────────────┘
```

- **卡片首页**：项目名、文件数、占用体积、最近更新、按类型的彩色比例条；首个预览是图片时会放大成主图（1.75 : 1 : 1 栅格）
- **卡内文件清单**：按最近修改排序，滚轮就能粗看这个项目都有什么，点一行直接跳到详情页对应位置
- **玻璃质感**：磨砂玻璃卡片（`backdrop-filter`）+ 品牌色氛围光背景 + 鼠标跟随高光；支持 `prefers-reduced-motion`
- **详情页**：左侧项目列表，右侧完整文件表 —— 类型筛选（带数量）、按最近修改 / 名称 / 大小排序、分页加载、跨项目搜索
- **定位**：任意文件一键在资源管理器里选中（`explorer /select`）

## 安装

插件以 bundle 形式装进 DSH profile（需要 DSH ≥ 0.2）：

```powershell
plugin_manager install_bundle  target: "D:\path\to\dsh-project-overview"
plugin_manager list_bundles    # 确认 @local/project-overview enabled: true
```

装完在 Web GUI 里刷新页面，左侧边栏会出现「项目资料」图标。

**装完第一件事是告诉它扫哪里**（默认值是占位符 `D:\Projects`，不改的话首页会是空的），三选一：

1. 在 profile 的 `cordis.patch.yml` 里加一条 id 覆盖：
   ```yaml
   - id: project-overview
     name: "@local/project-overview"
     config:
       root: 'D:\你的资料目录'
   ```
2. 或者改插件目录下的 `cordis.patch.yml` 的 `root`。
3. 或者在本机放一个私有文件：插件目录下新建 `.po-root`，里面只写一行路径（该文件已在 `.gitignore` 里，不会被提交）。

> 开发时可以直接把源码目录作为 `link:` 依赖装进去，改了 `client.js` / `index.js` 刷新页面即生效，不用重装。

## 配置

数据目录写在 `cordis.patch.yml` 的 `config.root`，也可以在 profile 里改 entry 配置：

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `root` | `D:\Projects` | 要总览的根目录，它下面的一级文件夹各算一个「项目」 |
| `maxDepth` | `12` | 递归深度上限 |
| `maxFilesPerProject` | `20000` | 单个项目最多收录多少文件（超出会标 `truncated`） |
| `cacheTtlMs` | `30000` | 扫描结果缓存时间，页面上的「刷新」会强制重扫 |
| `hideEmpty` | `true` | 隐藏没有文件的项目 |
| `highlightCount` | `6` | 每张卡片取几个预览（上限 12） |

以 `.` 开头的目录、`node_modules`、`.git`、`.obsidian` 这类工具目录，以及 ACL 修复残留的 形如 `*acl-recovery*` 的临时备份目录都会被跳过。

## 结构

```
dsh-project-overview/
├── package.json          # dsh.bundle.patch + dsh.client(platform: web)
├── cordis.patch.yml      # 插入 entry: project-overview，配置 root
├── index.js              # Host：递归扫描 + 3 条 /api 路由（走 connection.fetch 受信通道）
├── client.js             # Client：__ModuleLoader__ 模块，注册 sidebar.panellist + main
├── locale/{zh,en}.json   # 插件列表里的标题/简介
├── docs/DETAIL.md        # 插件详情页
└── icon.svg              # 插件图标
```

Host 侧只用 Node 内置模块（`fs/promises`、`path`、`child_process`），没有运行时依赖。

## 接口

`GET /api/project-overview/tree?refresh=1`

```jsonc
{
  "ok": true,
  "root": "D:\\Projects",
  "generatedAt": 1732680000000,
  "durationMs": 940,
  "truncated": false,
  "errors": [],
  "totals": { "projects": 3, "files": 1280, "dirs": 96, "bytes": 524288000 },
  "projects": [
    {
      "name": "项目A",
      "path": "D:\\Projects\\项目A",
      "fileCount": 642,
      "dirCount": 38,
      "bytes": 314572800,
      "newest": 1732670000000,
      "kinds": { "doc": 120, "image": 380, "pdf": 42 },
      "highlights": [["assets/cover.jpg", 204800, 1732670000000, "jpg", ""]],
      "files": [["docs/notes.md", 12345, 1732670000000, "md"]],
      "truncated": false
    }
  ]
}
```

文件用紧凑四元组 `[相对路径, 字节, 修改时间(ms), 扩展名]`；`highlights` 多一个标题位（只对 `md/markdown/txt/rst/org` 读文件头）。

其余两条：

- `GET /api/project-overview/thumb?project=…&rel=…` —— 图片缩略（`<= 12 MB`，只允许根目录内的图片扩展名）
- `POST /api/project-overview/reveal` `{ project, rel }` —— 在资源管理器里定位，路径做了越界校验

## 限制

- 扫描是**每次点击刷新时全量递归**，7k 文件量级约 0.3–1 秒；十万级目录建议以后加索引缓存
- 缩略图直接读原图字节，没有生成缩略图缓存（大图多时首屏会慢一点）
- Windows 专用：`reveal` 走 `explorer /select,`

## 许可

MIT
