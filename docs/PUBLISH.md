# Chrome 网上应用店发布步骤

## 一、发布前准备

| 项目 | 说明 |
|------|------|
| Google 账号 | 用于登录开发者控制台 |
| $5 注册费 | 一次性，[开发者控制台](https://chrome.google.com/webstore/devconsole) 支付 |
| 联系邮箱 | 填入隐私政策与商店页面 |
| 隐私政策 URL | 将 `docs/PRIVACY.md` 托管到可公开访问的 HTTPS 地址 |
| 商店截图 | 至少 1 张，1280×800，见 `store/SCREENSHOTS.md` |

## 二、打包扩展

```powershell
cd c:\Users\admin\Desktop\auto-print
npm run pack
```

输出：`dist/auto-print-v1.1.1.zip`

## 三、托管隐私政策

任选一种方式，获得类似 `https://xxx/PRIVACY.md` 的公开链接：

1. **GitHub Pages** — 推送仓库，Settings → Pages 启用
2. **Google Sites** — 新建站点，粘贴 `docs/PRIVACY.md` 内容
3. **Gitee Pages / 公司官网** — 任意 HTTPS 静态页

修改 `docs/PRIVACY.md` 中的邮箱为真实联系方式。

## 四、创建商店条目

1. 打开 https://chrome.google.com/webstore/devconsole
2. 点击 **新商品**
3. 上传 `dist/auto-print-v1.1.1.zip`

### 填写信息

| 字段 | 内容来源 |
|------|----------|
| 名称 | `store/listing-zh.md` → 扩展名称 |
| 简短说明 | `store/listing-zh.md` → 简短说明（≤132 字） |
| 详细说明 | `store/listing-zh.md` → 详细说明 |
| 类别 | 生产力工具 |
| 语言 | 中文（简体） |
| 图标 | `icons/icon128.png` |
| 截图 | 1280×800，至少 1 张 |

### 隐私权实践

- **单一用途**：批量将详情页导出 PDF 并自动命名
- **数据收集**：不收集用户数据（本地处理）
- **隐私政策 URL**：第三步的链接
- **权限说明**：复制 `store/permission-justification.md` 内容

## 五、提交审核

1. 检查必填项完整
2. 选择可见范围：
   - **公开** — 所有人可搜索
   - **不公开** — 仅链接可装（适合公司内部）
3. 点击 **提交审核**
4. 等待 1–3 个工作日

## 六、发布后

1. 审核通过后点击 **发布**
2. 记录商店链接，更新 README
3. 后续更新：改 `manifest.json` 版本号 → `npm run pack` → 控制台上传新版本

## 七、检查清单

```
[ ] zip 已打包（不含 node_modules）
[ ] 隐私政策 URL 可访问
[ ] 截图 ≥ 1 张
[ ] 权限说明已填写
[ ] 本地测试导出正常
[ ] 邮箱已替换占位符
```
