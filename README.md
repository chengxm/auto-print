# Auto Print — 详情页批量导出 PDF

Chrome / Edge 浏览器扩展，用于将后台管理系统中**批量打开的详情页**导出为 PDF，并根据页面字段**自动命名**文件。针对 **SAP Fiori Object Page** 等「内部滚动容器」页面做了专门优化。

**仓库地址：** https://github.com/chengxm/auto-print

---

## 功能概览

| 功能 | 说明 |
|------|------|
| 批量导出 | 扫描当前窗口匹配规则的标签页，勾选后一键批量导出 PDF |
| 自动命名 | 从页面 DOM 提取字段（标签文本 / CSS 选择器）作为文件名 |
| 随机兜底 | 取不到有效字段时自动随机命名，不中断导出 |
| 内部滚动 | 支持 SAP Fiori `page-opwrapper` 等内部滚动容器全页截图 |
| 多种模式 | 屏幕截图（推荐）、矢量打印 |
| 同名处理 | 批量导出时同名文件自动加 `_tabId` 后缀 |

---

## 快速开始

### 从 Chrome 网上应用店安装（推荐）

> 发布完成后，此处可替换为商店链接：
> `https://chrome.google.com/webstore/detail/扩展ID`

### 本地安装（开发者模式）

**Chrome**

1. 打开 `chrome://extensions/`
2. 开启右上角「**开发者模式**」
3. 点击「**加载已解压的扩展程序**」
4. 选择本项目文件夹

**Edge**

1. 打开 `edge://extensions/`
2. 开启「**开发人员模式**」
3. 点击「**加载解压缩的扩展**」
4. 选择本项目文件夹

---

## 使用流程

```
列表页批量打开详情页 → 等待全部加载完成 → 点击插件图标 → 勾选标签 → 导出 PDF
```

1. 登录公司后台，在列表页批量打开多个详情页（新标签）
2. **等待所有详情页加载完成**（含异步接口数据）
3. 对于 SAP Fiori 等长页面，建议**先手动滚到底再滚回顶部**，触发懒加载
4. 点击浏览器工具栏 **Auto Print** 图标
5. 勾选要导出的标签页，点击「**导出选中为 PDF**」
6. 弹窗自动关闭，导出完成后会有**桌面通知**
7. PDF 保存到浏览器默认下载目录

---

## 配置说明

右键插件图标 → **选项**，或点击弹窗右上角 ⚙。

### 1. URL 匹配规则

用于识别「详情页」标签，只有匹配的才会出现在导出列表。

| 场景 | 配置示例 |
|------|----------|
| 路径包含 detail | `/detail/` |
| 带 id 参数 | `detail\?id=` |
| 正则 | `https://admin\.example\.com/.+/view/` |

留空则匹配当前窗口所有普通网页（不含 `chrome://` 等）。

### 2. 文件名提取

#### 方式 A：按标签文本（无 id/class 时推荐）

页面布局为 `BTP Ticket Number: 10685499` 时：

| 配置项 | 填写 |
|--------|------|
| 提取方式 | 按标签文本 |
| 标签文本 | `BTP Ticket Number`（不含冒号） |

导出结果：`10685499.pdf`

#### 方式 B：CSS 选择器 / 元素 ID

| 配置项 | 填写 |
|--------|------|
| 提取方式 | CSS 选择器 |
| 选择器或 ID | `application-zdecision-component---ObjectPage--btpTicketNumberSmartField-text` |

> 纯 ID **无需加 `#`**，插件会自动识别 SAP 长 ID。

#### 文件名模板

| 变量 | 含义 |
|------|------|
| `{value}` | 提取的字段值 |
| `{title}` | 标签页标题 |
| `{date}` | 日期，如 `2026-06-30` |
| `{time}` | 时间，如 `143052` |
| `{tabId}` | 标签页 ID |

示例：`{value}_{date}.pdf` → `10685499_2026-06-30.pdf`

**无效值**（空、`-`、`N/A` 等）会触发随机命名，如 `export_143052_a1b2c3d4.pdf`。

### 3. PDF 导出选项

| 配置项 | 说明 |
|--------|------|
| **滚动容器** | 内部滚动页面的滚动元素。SAP Fiori 填 `[id$="--page-opwrapper"]` 或完整 ID |
| **导出方式** | 见下表 |
| **截图质量** | 50–100，仅截图模式生效 |

#### 导出方式对比

| 模式 | 适用场景 | 说明 |
|------|----------|------|
| **屏幕截图**（默认） | SAP Fiori、内部滚动后台 | 展开滚动容器 + CDP 截图，失败时逐帧拼接 |
| 矢量打印 | 需要可选中文字 | 样式可能变化 |

### 4. SAP Fiori 滚动容器配置

SAP Object Page 的滚动通常发生在 `page-opwrapper` 元素上，而非整页 window。

**推荐配置（通用）：**

```
[id$="--page-opwrapper"]
```

**指定单个应用（示例）：**

```
application-POAmendment-zdecision-component---ObjectPage--page-opwrapper
```

**如何确认滚动元素：**

1. 打开详情页，按 F12
2. 选中滚动区域，查看 Elements 面板中高亮的元素 ID
3. 在 Console 验证：

```javascript
const el = document.querySelector('[id$="--page-opwrapper"]');
el.scrollTop = 99999;
console.log('可滚动距离:', el.scrollTop, 'px');
el.scrollTop = 0;
```

若 `可滚动距离` 大于 0，说明找对了元素。

---

## 截图原理（技术说明）

针对「页面 body 不滚动、内容在内部 div 滚动」的现代后台（SAP Fiori、Salesforce Lightning 等），插件按以下顺序尝试：

1. **展开滚动容器 + CDP 单次截图** — 临时将 `page-opwrapper` 的 `overflow` 改为 `visible`，拉高高度，用 Chrome DevTools Protocol 一次性截取全页
2. **内部滚动逐帧拼接** — 对滚动容器设置 `scrollTop`，逐段截图后拼接
3. **全页 DOM 展开截图** — 展开所有可滚动区域
4. **Window 滚动拼接** — 传统整页滚动
5. **单屏截图** — 最终兜底

---

## 权限说明

| 权限 | 用途 |
|------|------|
| `tabs` | 扫描匹配的标签页、切换焦点 |
| `storage` | 保存用户配置 |
| `scripting` | 注入脚本提取字段名、控制滚动 |
| `debugger` | 调用 CDP 截图 API 实现全页捕获 |
| `downloads` | 保存 PDF 到本地 |
| `notifications` | 批量导出完成通知 |
| `<all_urls>` | 在用户访问的后台页面上执行上述功能 |

导出时浏览器可能短暂显示「**正在受到自动测试软件的控制**」，这是 `debugger` API 的正常提示，导出完成后自动消失。

隐私政策见 [docs/PRIVACY.md](docs/PRIVACY.md)。

---

## 项目结构

```
auto-print/
├── manifest.json           # 扩展清单
├── background.js           # 后台：截图、PDF 生成、下载
├── scroll-capture.js       # 滚动检测、容器展开、字段提取
├── image-stitch.js         # 截图拼接
├── pdf-image.js            # JPEG → PDF
├── popup/                  # 弹窗 UI
├── options/                # 设置页
├── icons/                  # 扩展图标
├── docs/                   # 文档与隐私政策
├── store/                  # 商店上架文案
└── scripts/                # 打包脚本
```

---

## 打包发布

```powershell
# Windows
.\scripts\pack.ps1

# 输出：dist/auto-print-v1.1.0.zip
```

上架步骤见 [docs/PUBLISH.md](docs/PUBLISH.md)（简明版）或 [docs/CHROME_WEB_STORE.md](docs/CHROME_WEB_STORE.md)（详细版）。

---

## 常见问题

**Q: PDF 只有一屏、缺少滚动以下内容？**

- 确认设置中「滚动容器」指向 `page-opwrapper`
- 导出前先手动滚到底触发懒加载
- 在 Console 验证 `scrollTop` 是否可大于 0（见上文 SAP 配置）

**Q: 文件名是随机字符串？**

- 检查 CSS 选择器 / 标签文本是否正确
- 等待页面异步数据加载完成后再导出
- 插件会最多等待 5 秒重试提取

**Q: 导出时页面样式短暂变化？**

- 展开滚动容器时会有临时 CSS 修改，导出完成后自动恢复

## 相关文档

- [发布步骤（简明）](docs/PUBLISH.md)
- [隐私政策](docs/PRIVACY.md)
- [商店 listing 文案（中文）](store/listing-zh.md)
- [商店 listing 文案（英文）](store/listing-en.md)
