# Chrome Web Store 权限说明（审核用）

提交审核时，在「隐私权实践」→「权限」或「审核说明」中可粘贴以下内容。

---

## 单一用途（Single Purpose）

本扩展的唯一用途是：**将用户主动选择的后台管理系统详情页导出为 PDF，并根据页面 HTML 字段自动命名文件。** 不提供通用网页自动化、广告拦截或其他无关功能。

---

## 各权限理由

### `tabs`

读取当前浏览器窗口中的标签页 URL 和标题，用于：
- 根据用户配置的 URL 规则筛选详情页
- 在导出列表中显示标签信息
- 导出前切换焦点到目标标签页

### `storage`

保存用户在选项页配置的 URL 匹配规则、CSS 选择器、文件名模板、滚动容器选择器等设置。

### `scripting`

在用户点击「导出」后，向目标页面注入脚本，用于：
- 从 DOM 提取文件名字段
- 检测和控制内部滚动容器（如 SAP page-opwrapper）
- 临时展开滚动区域以完成全页截图

仅在用户主动触发导出时执行，非后台持续注入。

### `debugger`

调用 Chrome DevTools Protocol（CDP）的 `Page.captureScreenshot` 接口，实现：
- 内部滚动容器的全页截图（展开容器 + captureBeyondViewport）
- 逐帧截图拼接

这是实现 SAP Fiori 等「非 window 滚动」页面完整 PDF 导出的必要 API。`chrome.tabs.captureVisibleTab` 只能截取当前视口，无法满足需求。

导出完成后立即 detach debugger，不会持续控制浏览器。

### `downloads`

将生成的 PDF 文件保存到用户默认下载目录。

### `notifications`

批量导出全部完成后，显示本地桌面通知告知用户成功/失败数量。

### `host_permissions: <all_urls>`

用户访问的后台管理系统域名各不相同（内网、SAP BTP、自建 OA 等），无法预先枚举。扩展仅在用户打开插件并主动导出时，对当前标签页执行脚本和截图，不会访问用户未操作的其他网站。

---

## 数据处理方式

- 所有 PDF 生成、截图、字段提取均在用户浏览器**本地**完成
- **不**向任何开发者服务器上传页面内容、URL 或个人信息
- **不**使用第三方分析或追踪服务
- 用户配置通过 `chrome.storage.sync` 存储（由 Google Chrome 同步机制管理，若用户启用）

---

## 关于「正在受到自动测试软件的控制」提示

这是 Chrome 对 `debugger` API 的安全提示，与 Selenium/Puppeteer 等自动化工具相同。本扩展仅在用户点击导出后的数秒至数十秒内 attach debugger，完成后自动解除，不会长期控制浏览器。
