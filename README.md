# 灵动面板 LingPanel

**Windows 优先的贴顶本地工作台** — 一枚小胶囊悬在屏幕边缘，点开就是待办、Markdown 笔记、链接、番茄钟、论文归档与 AI 对话日志。

数据默认完全留在本机：没有账号、没有云同步、没有遥测。

当前版本为 **1.0.0**。沿用 0.3.x 的本地工作区与备份格式。

### 1.0 更新

[查看 0.3.9 与 1.0.0 的性能复测记录](docs/performance-1.0.md)

- 默认大小下，首页一屏展示待办、最近笔记、番茄钟、剪贴板和常用链接。小窗口自动折叠导航文字。
- 展开和收起各调整一次窗口尺寸。收起后保留托盘入口，胶囊不占用 Windows 任务栏。
- 页面脚本按需加载。待办按状态分页，截图仅渲染可见区域附近的缩略图，切页时释放可重建的列表并保留输入草稿。
- 工作区仍以临时文件原子替换。保存设置时可复用未修改的大列表，缓存上限为 8 MiB，跨进程只返回所改分区。
- Windows 默认关闭硬件加速以减少常驻内存。若高分辨率屏幕上的滚动不流畅，可在「设置 → 外观 → 硬件加速」开启，从托盘退出后重新启动。

---

## 目录

- [截图与形态](#截图与形态)
- [设计原则](#设计原则)
- [功能一览](#功能一览)
- [快速开始](#快速开始)
- [使用指南](#使用指南)
- [AI 完成提醒](#ai-完成提醒)
- [剪贴板](#剪贴板)
- [论文归档](#论文归档)
- [数据与备份](#数据与备份)
- [图标与品牌](#图标与品牌)
- [项目结构](#项目结构)
- [开发与测试](#开发与测试)
- [打包发布](#打包发布)
- [License](#license)

---

## 截图与形态

![LingPanel 1.0 工作台，使用演示数据](docs/dashboard-1.0-dark.png)

[查看浅色主题](docs/dashboard-1.0-light.png)

工作台和胶囊都可拖到屏幕边缘吸附。

| 形态 | 说明 |
| --- | --- |
| **胶囊（收起）** | 默认约 200×36 的深色小条，带呼吸光点；贴顶/贴边可自动隐藏 |
| **工作台（展开）** | 默认约 760×560，左侧导航，右侧工作区，可拖动和调整大小 |

**停靠位置**（拖到边缘松手即可吸附，并记住所在显示器）：

- 顶部居中 / 顶部左侧 / 顶部右侧
- 左侧停靠 / 右侧停靠
- 屏幕中央（浮动）

**品牌与主题**：产品标识为 **LING**。三套主题：

| 主题 | 主色 | 氛围 |
| --- | --- | --- |
| 极光夜 | `#6C8CFF` / `#92A0FF` | 深空蓝紫，默认 |
| 晨光 | `#F6F7FB` | 浅灰白 |
| 薄荷 | `#2DD4BF` | 清冷青绿 |

色板锚点：背景 `#0B0F14` · 强调 `#7B8CFF` · 辅助 `#2DD4BF`。

---

## 设计原则

贴顶工具很容易踩坑，LingPanel 在实现里优先保证下面几件事：

| 场景 | 做法 |
| --- | --- |
| 输入时被面板挡住、看不到输入法候选 | **输入焦点模式**：聚焦输入框时临时取消 `alwaysOnTop`，展开窗足够大，不使用 toolbar 窗类 |
| 笔记只能当纯文本 | 内置轻量 Markdown 渲染：标题/列表/代码块/表格/引用，编辑时可预览 |
| 顶栏/刘海条过大挡页面 | 默认**小胶囊**（200×36），宽高可调，支持六种停靠位 |
| 展开卡顿、布局僵硬 | 一次更新原生窗口尺寸，导航支持收缩，可拖拽、居中浮动及调整展开尺寸 |
| 界面单调 | 三套主题：极光夜 / 晨光 / 薄荷 |
| 数据隐私 | 全部落在本地 JSON，无账号、无云、无遥测 |

---

## 功能一览

### 核心工作台

- **首页** — 在同一页勾选待办、快速记录笔记、启动专注、打开链接和整理剪贴板
- **待办** — 四种状态（今天 / 进行中 / 待反馈 / 已完成，可改名与改色），默认到期当天 23:30，状态流转与逾期提示
- **笔记** — Markdown 速记，搜索、智能标题、实时预览
- **链接** — 保存常用网址，在系统浏览器中打开网页，后台抓取标题（阻断 localhost / 内网，仅用于展示）
- **番茄钟** — 可配置专注/短休/长休时长与长休周期，完成系统通知，保留历史
- **论文** — 扫描下载目录中的 PDF，按主题归档到论文库，读元数据补全标题/年份，支持内容去重
- **AI 对话日志** — 记录与 AI 工具的问答（手动或剪贴板），按会话组织
- **截图** — 扫描截图目录（默认 Snipaste 的自动保存目录），像晾衣服一样横向挂成一排；可存进笔记、复制到剪贴板、打开或删除
- **节律** — 本机工作节律：净工作时长、阅读/键入字数、软件占用、24 小时分布与近两周趋势；**可切换日期查看历史任意一天，趋势图可切换统计口径**（可在设置中隐藏入口）
- **设置** — 主题、停靠、尺寸、IME 策略、贴边隐藏、开机启动、剪贴板监听、论文库路径、外部编辑器、数据导入导出

### 系统集成

- **托盘图标** — 展开 / 收起 / 跳转各页 / 退出
- **全局快捷键** — `Alt+Space` 切换胶囊 ↔ 工作台
- **置顶策略** — 默认 screen-saver 级置顶；输入时临时让位给输入法候选
- **贴边自动隐藏** — 收起后光标离开可滑入边缘，靠近热点唤出（双屏接缝边禁用，避免掉缝）
- **单实例** — 重复启动会激活已有实例

### 本地 AI 完成提醒（默认关闭）

本地 HTTP 服务，接收 Codex / Claude / GPT 等工具的任务完成通知。详见下文。

### 剪贴板工作流

可选监听系统剪贴板，将新内容送入收件箱，一键归档为笔记 / 链接 / 待办 / AI 日志。

---

## 快速开始

### 环境要求

- Windows 10 / 11（优先支持）
- Node.js **18+**（开发建议 22）
- 约 200 MB 磁盘（含 Electron）

### 从源码运行

```powershell
git clone git@github.com:Little-Qi/Ling-Panel.git
cd Ling-Panel
npm install
npm test
npm start
```

### 安装正式包

从 [GitHub Releases](https://github.com/Little-Qi/Ling-Panel/releases/latest) 下载对应版本的 `LingPanel-<版本>-setup.exe`，双击安装即可。安装器为 NSIS，可选「仅为我」或「所有用户」，
也能自定义安装目录、创建桌面与开始菜单快捷方式；已装过旧版时会沿用原安装位置直接覆盖升级。卸载默认**保留**用户数据。

---

## 使用指南

### 胶囊 ↔ 工作台

| 操作 | 效果 |
| --- | --- |
| 点击胶囊 | 展开工作台 |
| 在 Windows 任务栏关闭或最小化面板 | 收回到胶囊，任务栏按钮消失；点击托盘图标可重新展开 |
| 点击「收起」/ 按 `Esc` | 收回到胶囊 |
| `Alt+Space` | 全局切换 |
| 拖拽胶囊 | 移动；松手靠近边缘自动吸附 |
| 点击胶囊上的 `›` | 展开（与点击胶囊相同） |

### 输入法友好

聚焦任意输入框时会**临时取消置顶**，避免输入法候选被面板挡住；失焦后立即恢复置顶。可在设置中关闭该行为。

### 贴边隐藏

收起状态下，光标离开一段时间后面板滑入屏幕边缘，只留一条窄缝（可配置露出像素）；光标扫过热点区域即重新弹出。  
双屏接缝边会自动禁用滑出，防止叠到另一块屏或掉进显示器缝隙。

### 待办工作流

1. 在输入框回车即可快速添加（默认到期今天 23:30）
2. 勾选复选框完成待办，或用每行的下拉菜单调整状态
3. 首页展示未完成总数，按截止时间从早到晚显示前三项，逾期时间以红色标出

### Markdown 笔记

支持：

- `#` ～ `######` 标题
- **粗体** / *斜体* / `行内代码`
- 有序 / 无序列表
- ``` 代码块 ```
- > 引用
- 表格
- [链接](https://example.com)

---

## AI 完成提醒

面板在本机监听：

```text
POST http://127.0.0.1:43822/notify/{source}
Content-Type: application/json
```

**允许的 source**：`codex` · `claude` · `gpt` · `ling` · `system`（其余 403）

**请求体示例**：

```json
{
  "title": "任务已完成",
  "project": "my-project",
  "task_id": "demo",
  "message": "可选补充说明"
}
```

**默认关闭**。在「设置 → AI 提醒」中打开后才会处理请求。

### 命令行示例

```powershell
curl -X POST http://127.0.0.1:43822/notify/codex `
  -H "Content-Type: application/json" `
  -d "{\"title\":\"任务已完成\",\"project\":\"my-project\",\"task_id\":\"demo\"}"
```

仓库内附带转发示例脚本：

```powershell
node scripts/codex-notify.js "任务已完成" "my-project"
node scripts/claude-notify.js "任务已完成" "my-project"
```

可配合 Codex / Claude Code 的 hooks，在会话结束时调用上述脚本。

---

## 剪贴板

| 设置 | 默认 | 说明 |
| --- | --- | --- |
| 监听剪贴板 | 开 | 新文本进入收件箱 |
| 剪贴板变更通知 | 关 | 弹出系统通知 |

在首页处理最新一条记录，可复制、存片段、转笔记或丢弃。点击「剪贴板」进入完整收件箱，查看已收藏的片段。应用内归档弹层也支持链接、待办和 AI 对话。

---

## 论文归档

- 可配置**论文库根目录**（默认在用户文档下，亦可改到 `D:\paper` 等）
- 可配置**下载目录**，扫描其中 PDF
- 按主题（如 Seq / Rec）分子目录归档
- 读取 PDF 元数据与文件名启发式，补全标题、年份、会议
- **内容哈希去重**：同一 PDF 换名重复下载不会重复入库
- 忽略列表保存在论文库 `_manifest/ignore.json`，与库一起迁移

归档模式支持「复制」或「移动」。

---

### 外部 Markdown 编辑器（灵墨 LingMark）

仓库内自带一个独立的 Markdown 编辑器 **灵墨 LingMark**（见 [`md-editor/`](md-editor/README.md)），
与本应用完全独立，只共享「被调用打开文件」这一层关系。

- 笔记页点「**外部编辑**」→ 笔记导出成 `.md` → 用灵墨打开；在灵墨里保存后**自动回写**到本应用的笔记
- 设置页可指定灵墨的 `LingMark.exe` 路径，留空则自动探测常见安装位置
- 灵墨也可以独立使用：双击 `.md` 文件、用「打开方式」选它、或者 `LingMark.exe 某个.md`

### 开发期提示

开发版与安装版**共用同一份 userData**（`%APPDATA%\ling-panel`），因此二者**不能同时运行**——
单实例锁会互相顶掉，表现为开发版启动即退出（无任何日志）。

想同时跑，用环境变量给开发实例换一个独立目录：

```powershell
$env:LING_PANEL_USERDATA = "$env:TEMP\ling-dev-userdata"
npm start
```

## 数据与备份

**全部业务数据在一个本地 JSON 文件里**，无账号、无云、无遥测。

### 默认位置

```text
%APPDATA%\ling-panel\data\workspace.json    # 开发模式（npm start）
%APPDATA%\ling-panel\data\workspace.json    # 安装包（userData 已锁定为 ling-panel）
```

> 主进程固定 `userData` 为 `%APPDATA%\ling-panel`，开发与安装包共用同一目录，避免重装后看起来像数据被清空。

### 自定义数据目录

```powershell
$env:LING_PANEL_DATA = "D:\LingPanelData"
npm start
```

### 导出 / 导入

设置页提供：

- **打开数据目录**
- **导出 workspace.json**
- **导入 workspace.json**（导入前将当前文件保留为 `workspace.json.bak-<唯一标识>`）

论文库文件夹不在 workspace.json 内，迁移时把论文库目录一并拷走即可。

### 持久化实现要点

1. 启动时读取并校验工作区。文件损坏时可恢复上一份快照、选择其他备份或新建空库。恢复或新建前会保留损坏的原件。
2. 用户修改先写入临时文件，再原子替换工作区。上一份工作区保存在同目录的 `workspace.json.bak`。
3. 活动统计在内存中累计，最多每分钟写入一次。保存其他内容、导出工作区或正常退出时也会一并写入。

字段说明详见 [docs/DATA.md](docs/DATA.md)。

---

## 图标与品牌

应用图标为**手绘 SVG 矢量**，透明底、无水印，与产品 UI 同一设计语言：

- **主图标**（`assets/ling-icon.svg`）：深色圆角方砖 + 悬浮胶囊 + 灵珠 + 展开尖括号
- **托盘图标**（`assets/ling-icon-tray.svg`）：简化胶囊，16px 更清晰
- 导出：`app-icon.png`（1024）· `app-icon.ico`（16–256 多帧）· `ling-panel.png`

重新生成图标（需要 Node，sharp 来自 MiMo 运行时或自行安装）：

```powershell
# 在可解析 sharp 的环境下
node scripts/build-icons.mjs
```

打包时 `scripts/afterPack.cjs` 会用 resedit 把 ICO 和版本信息写入 `LingPanel.exe`（不依赖联网下载 winCodeSign）。

---

## 项目结构

```text
ling-panel/
├─ main.js                 # Electron 主进程入口（IPC、快捷键、单实例）
├─ preload.js              # contextBridge：window.ling
├─ package.json            # 脚本与 electron-builder 配置
├─ assets/                 # 矢量图标与导出位图 / ICO
├─ scripts/
│  ├─ afterPack.cjs        # 打包后写入 exe 图标与版本
│  ├─ build-icons.mjs      # SVG → PNG/ICO
│  ├─ codex-notify.js      # AI 通知示例
│  └─ claude-notify.js
├─ src/
│  ├─ main/
│  │  ├─ window-manager.js # 胶囊/工作台窗口、托盘、多屏停靠、贴边隐藏
│  │  ├─ store.js          # 本地 JSON 持久化
│  │  ├─ notify-server.js  # 127.0.0.1 AI 完成提醒
│  │  ├─ clip-notify.js    # 剪贴板监听与归档
│  │  ├─ ai-log.js         # AI 对话日志
│  │  ├─ paper-lib.js      # 论文库
│  │  └─ pdf-hints.js      # PDF 元数据/标题启发式
│  └─ renderer/
│     ├─ index.html / styles.css / app.js
│     ├─ lib/              # Markdown、DOM 工具
│     └─ views/            # home / todo / notes / links / pomodoro / papers / ailog / insights / settings
├─ tests/                  # node:test 单测（106）
└─ docs/                   # DESIGN / DATA / ISSUES
```

---

## 开发与测试

```powershell
# 单元测试（node:test，无额外框架）
npm test

# 开发启动
npm start

# 仅测某一文件
node --test tests/store.test.js
```

测试覆盖：存储、Markdown、剪贴板归档与全量管理器、AI 日志、通知服务白名单、论文解析与去重、节律统计（含日期切换）、全局按键计数契约、首页渲染、可展开文本等。

设计说明见 [docs/DESIGN.md](docs/DESIGN.md)，数据说明见 [docs/DATA.md](docs/DATA.md)，
构建/安装环境说明（含“为什么不能直接双击 dist 里的安装包”）见 [docs/BUILD-ENV.md](docs/BUILD-ENV.md)。

---

## 打包发布

```powershell
npm run build:win
```

产物：

| 文件 | 说明 |
| --- | --- |
| `dist/LingPanel-<version>-setup.exe` | NSIS 安装包（推荐） |
| `dist/win-unpacked/` | 免安装目录（可直接跑 `LingPanel.exe`） |

打包注意：

1. 依赖 `electron-builder`；首次若需联网拉 winCodeSign，可配置镜像：`ELECTRON_BUILDER_BINARIES_MIRROR`
2. 本仓库使用 `afterPack` 本地写入图标和产品版本，**无需**打开 `signAndEditExecutable`（那会强制联网）
3. 未配置代码签名时会跳过签名，不影响本地分发
4. `npm run build:win` 结束时会跑 `scripts/check-installer.js` 体检产物：安装包小于 20 MB 直接判失败。
   这是为了拦住「NSIS 弹窗卡住、dist 里只剩几百 KB 残缺包」的情况
5. 装包阶段如果弹出 `Error writing temporary file. Make sure your temp folder is valid.`：
   说明低完整性安装器写不进 `%TEMP%\Low`。`scripts/build-env.js` 每次构建前会确保
   该目录存在并设为 Low 完整性；仍报错时手动删掉 `%TEMP%\Low` 后重试
6. 安装器是 assisted 模式：会出现「仅为我 / 所有用户」的选择，选「所有用户」时才需要管理员权限。
   升级时 `initMultiUser` 会读注册表里旧版的安装位置，默认原地覆盖，不会留下两份
7. **不要直接在项目目录里双击安装包验收**：本工作区目录带低完整性/受限策略，从它启动的安装器会被降权，
   表现为「Error writing temporary file」，或选「所有用户」时弹「运行方式」凭据框。
   先把 `setup.exe` 复制到项目外的普通目录（如 `C:\Installers\`）再运行，细节见
   [docs/BUILD-ENV.md](docs/BUILD-ENV.md)

升级版本时请同步修改 `package.json` 的 `version`。

---

## License

[MIT](LICENSE)
