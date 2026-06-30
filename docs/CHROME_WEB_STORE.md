# Chrome 网上应用店上架指南

本文档说明如何将 **Auto Print** 扩展发布到 [Chrome Web Store](https://chrome.google.com/webstore)。

> **注意**：上架需您本人操作 Google 开发者账号，AI 或第三方无法代您提交。一次性注册费约 **$5 USD**。

---

## 前置准备清单

- [ ] Google 账号
- [ ] 支付 $5 注册 [Chrome Web Store 开发者账号](https://chrome.google.com/webstore/devconsole)
- [ ] 扩展打包 zip（运行 `npm run pack` 或 `.\scripts\pack.ps1`）
- [ ] 隐私政策公开 URL（托管 [PRIVACY.md](./PRIVACY.md)）
- [ ] 商店截图至少 1 张（1280×800 或 640×400）
- [ ] 图标 128×128（已有 `icons/icon128.png`）
- [ ] 联系邮箱（用于商店页面与隐私政策）

---

## 第一步：注册开发者账号

1. 访问 https://chrome.google.com/webstore/devconsole
2. 使用 Google 账号登录
3. 同意开发者协议并支付 **$5** 一次性费用
4. 等待账号激活（通常即时）

---

## 第二步：打包扩展

在项目根目录执行：

```powershell
.\scripts\pack.ps1
```

或：

```bash
npm run pack
```

生成文件：`dist/auto-print-v1.1.0.zip`

**zip 内应包含：**

```
manifest.json
background.js
scroll-capture.js
image-stitch.js
pdf-image.js
html2canvas-capture.js
popup/
options/
icons/
libs/
```

**不应包含：** `node_modules/`、`.git/`、`docs/`、`store/`、`scripts/`、`dist/`

---

## 第三步：托管隐私政策

Chrome 要求提供**可公开访问**的隐私政策 URL。

可选方式：

| 方式 | 步骤 |
|------|------|
| **GitHub Pages** | 将 `docs/PRIVACY.md` 推送到 GitHub 仓库，启用 Pages |
| **Google Sites** | 新建站点，粘贴隐私政策内容，发布 |
| **Gist / 静态页** | 任何 HTTPS 公开链接均可 |

上架时在开发者控制台填写该 URL。

---

## 第四步：创建商店条目

1. 打开 [开发者控制台](https://chrome.google.com/webstore/devconsole)
2. 点击「**新商品**」
3. 上传 `dist/auto-print-v1.1.0.zip`

### 商品详情（复制自 store/ 目录）

| 字段 | 文件 / 说明 |
|------|-------------|
| 扩展名称 | `Auto Print - Batch PDF Export` |
| 简短说明（132 字符内） | 见 [store/listing-zh.md](../store/listing-zh.md) |
| 详细说明 | 见 [store/listing-zh.md](../store/listing-zh.md) |
| 英文说明（可选） | 见 [store/listing-en.md](../store/listing-en.md) |
| 类别 | **生产力工具 (Productivity)** |
| 语言 | 中文（简体）、English |

### 图片资源

| 类型 | 规格 | 说明 |
|------|------|------|
| 商店图标 | 128×128 | 使用 `icons/icon128.png` |
| 截图 | 1280×800 或 640×400 | 至少 1 张，建议 3–5 张 |
| 宣传图（可选） | 440×280 | 小图块 |
| 宣传图（可选） | 920×680 | 顶部大图 |

**建议截图内容：**

1. 插件弹窗 — 标签列表与导出按钮
2. 设置页 — URL 规则与文件名配置
3. SAP 详情页导出后的 PDF 效果
4. 批量导出完成通知

### 隐私权实践

在控制台填写：

- **单一用途说明**：
  > 批量将用户打开的后台管理系统详情页导出为 PDF，并根据页面字段自动命名文件。

- **权限理由**（参考 [store/permission-justification.md](../store/permission-justification.md)）

- **数据收集**：
  - 选择「**不收集用户数据**」或说明仅本地处理、不上传服务器

- **隐私政策 URL**：第三步托管的链接

---

## 第五步：提交审核

1. 检查所有必填项（图标、截图、说明、隐私政策）
2. 选择可见范围：
   - **公开**：所有人可搜索安装
   - **不公开**：仅持有链接者可安装（适合公司内部）
3. 点击「**提交审核**」

### 审核时长

通常 **1–3 个工作日**，复杂权限（如 `debugger`、`<all_urls>`）可能稍长。

### 常见拒审原因与应对

| 原因 | 应对 |
|------|------|
| 隐私政策缺失或不可访问 | 确保 URL 为 HTTPS 且无需登录 |
| 权限说明不清 | 在详细说明和权限理由中解释 debugger 用于全页截图 |
| 单一用途不明确 | 强调仅用于 PDF 导出，非通用自动化 |
| 截图与功能不符 | 使用真实界面截图 |

---

## 第六步：发布与更新

审核通过后：

1. 在控制台点击「**发布**」
2. 记录商店链接：`https://chrome.google.com/webstore/detail/扩展ID`
3. 将链接更新到 README.md

### 发布新版本

1. 修改 `manifest.json` 中的 `version`（必须递增）
2. 重新打包 zip
3. 开发者控制台 → 该扩展 → 「**上传新版本**」
4. 填写版本说明后提交审核

---

## 公司内部分发（不上架）

若仅公司内部使用，可不上架 Chrome Web Store：

1. **打包 .crx**（Chrome 企业策略）
2. **组策略部署**（Windows AD + Chrome Enterprise）
3. **继续开发者模式加载**（适合小团队）

---

## 检查清单（提交前）

```
[ ] manifest.json version 已更新
[ ] zip 不含 node_modules
[ ] 隐私政策 URL 可公开访问
[ ] 商店截图 ≥ 1 张
[ ] 简短说明 ≤ 132 字符
[ ] 联系邮箱已填写
[ ] debugger / all_urls 权限已说明
[ ] 本地测试导出功能正常
```

---

## 参考链接

- [Chrome Web Store 发布文档](https://developer.chrome.com/docs/webstore/publish)
- [Manifest V3 要求](https://developer.chrome.com/docs/extensions/mv3/intro/)
- [隐私政策要求](https://developer.chrome.com/docs/webstore/program-policies/privacy)
- [权限警告说明](https://developer.chrome.com/docs/extensions/mv3/permission_warnings/)
