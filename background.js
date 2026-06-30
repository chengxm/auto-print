const DEFAULT_CONFIG = {
  urlPattern: "",
  extractionMode: "label",
  filenameSelector: "",
  filenameLabel: "BTP Ticket Number",
  filenameAttribute: "text",
  filenameTemplate: "{value}.pdf",
  captureMode: "screenshot",
  scrollSelector: '[id$="--page-opwrapper"]',
  imageQuality: 90,
  printBackground: true,
  landscape: false,
  paperWidth: 8.27,
  paperHeight: 11.69,
  marginTop: 0.4,
  marginBottom: 0.4,
  marginLeft: 0.4,
  marginRight: 0.4,
  scale: 1
};

importScripts("pdf-image.js", "image-stitch.js");

async function runPageScript(tabId, func, args = []) {
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId },
    world: "MAIN",
    func,
    args
  });
  return result;
}

async function getConfig() {
  const { config } = await chrome.storage.sync.get("config");
  return { ...DEFAULT_CONFIG, ...config };
}

function sanitizeFilename(name) {
  return name
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200) || "untitled";
}

function generateRandomFilename() {
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `export_${time}_${id}`;
}

function buildFilename(template, value, tab, suffix) {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;

  let filename = template
    .replace(/\{value\}/g, value)
    .replace(/\{title\}/g, tab.title || "page")
    .replace(/\{date\}/g, date)
    .replace(/\{time\}/g, time)
    .replace(/\{tabId\}/g, String(tab.id));

  if (suffix) {
    filename = filename.replace(/\.pdf$/i, "") + `_${suffix}.pdf`;
  }

  if (!filename.toLowerCase().endsWith(".pdf")) {
    filename += ".pdf";
  }
  return sanitizeFilename(filename);
}

function resolveUniqueFilename(template, value, tab, usedFilenames) {
  let filename = buildFilename(template, value, tab);
  if (!usedFilenames.has(filename)) {
    usedFilenames.add(filename);
    return filename;
  }
  filename = buildFilename(template, value, tab, String(tab.id));
  if (!usedFilenames.has(filename)) {
    usedFilenames.add(filename);
    return filename;
  }
  filename = buildFilename(template, value, tab, `${tab.id}_${Date.now()}`);
  usedFilenames.add(filename);
  return filename;
}

function urlMatchesPattern(url, pattern) {
  if (!pattern || !pattern.trim()) return true;
  try {
    const regex = new RegExp(pattern.trim());
    return regex.test(url);
  } catch {
    return url.includes(pattern.trim());
  }
}

async function waitForTabComplete(tabId, timeoutMs = 30000) {
  const tab = await chrome.tabs.get(tabId);
  if (tab.status === "complete") return tab;

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error("页面加载超时"));
    }, timeoutMs);

    function listener(updatedTabId, info) {
      if (updatedTabId === tabId && info.status === "complete") {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        chrome.tabs.get(tabId).then(resolve).catch(reject);
      }
    }
    chrome.tabs.onUpdated.addListener(listener);
  });
}

async function extractFilenameFromTab(tabId, config) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["scroll-capture.js"],
      world: "MAIN"
    });

    for (let i = 0; i < 10; i++) {
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId },
        world: "MAIN",
        func: (mode, selector, label, attribute) => {
          return window.autoPrintExtractValue(mode, selector, label, attribute);
        },
        args: [
          config.extractionMode,
          config.filenameSelector,
          config.filenameLabel,
          config.filenameAttribute
        ]
      });
      if (result) return result;
      await new Promise((r) => setTimeout(r, 500));
    }
    return null;
  } catch {
    return null;
  }
}

function hasFilenameConfig(config) {
  if (config.extractionMode === "label") {
    return Boolean(config.filenameLabel?.trim());
  }
  return Boolean(config.filenameSelector?.trim());
}

function isValidExtractedValue(value, config) {
  if (value === null || value === undefined) return false;

  const trimmed = String(value).replace(/\s+/g, " ").trim();
  if (!trimmed) return false;

  const invalidValues = new Set([
    "-",
    "--",
    "—",
    "n/a",
    "na",
    "null",
    "undefined",
    "none",
    "无",
    "暂无"
  ]);
  if (invalidValues.has(trimmed.toLowerCase())) return false;

  if (config.extractionMode === "label" && config.filenameLabel?.trim()) {
    const label = config.filenameLabel.trim();
    const lower = trimmed.toLowerCase();
    const lowerLabel = label.toLowerCase();
    if (lower === lowerLabel || lower === `${lowerLabel}:`) return false;
    if (lower.startsWith(lowerLabel) && trimmed.length <= label.length + 2) return false;
  }

  // 纯数字或字母数字编号视为有效（如 SAP BTP Ticket Number）
  if (/^[A-Za-z0-9_-]{4,}$/.test(trimmed)) return true;

  return trimmed.length >= 2;
}

function resolveFilenameValue(rawValue, config, tab) {
  if (isValidExtractedValue(rawValue, config)) {
    return { value: String(rawValue).replace(/\s+/g, " ").trim(), usedFallback: false };
  }

  if (!hasFilenameConfig(config) && isValidExtractedValue(tab.title, config)) {
    return { value: tab.title.trim(), usedFallback: false };
  }

  return { value: generateRandomFilename(), usedFallback: true };
}

function attachDebugger(tabId) {
  return new Promise((resolve, reject) => {
    chrome.debugger.attach({ tabId }, "1.3", () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      resolve();
    });
  });
}

function detachDebugger(tabId) {
  return new Promise((resolve) => {
    chrome.debugger.detach({ tabId }, () => resolve());
  });
}

function sendDebuggerCommand(tabId, method, params = {}) {
  return new Promise((resolve, reject) => {
    chrome.debugger.sendCommand({ tabId }, method, params, (result) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      resolve(result);
    });
  });
}

function pixelsToInches(px) {
  return Math.max(px / 96, 1);
}

async function getLayoutSize(tabId) {
  const metrics = await sendDebuggerCommand(tabId, "Page.getLayoutMetrics");
  const width = Math.ceil(
    metrics.cssVisualViewport?.clientWidth ||
      metrics.layoutViewport?.clientWidth ||
      metrics.contentSize?.width ||
      1280
  );
  const height = Math.ceil(
    metrics.cssContentSize?.height ||
      metrics.contentSize?.height ||
      metrics.cssVisualViewport?.clientHeight ||
      800
  );
  return { width, height };
}

async function ensureScrollCaptureScript(tabId) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["scroll-capture.js"],
    world: "MAIN"
  });
}

async function getPageCaptureInfo(tabId) {
  await ensureScrollCaptureScript(tabId);
  return runPageScript(tabId, () => window.autoPrintGetPageInfo());
}

async function captureVisibleTabJpeg(windowId, quality) {
  const dataUrl = await chrome.tabs.captureVisibleTab(windowId, {
    format: "jpeg",
    quality: Math.min(100, Math.max(50, quality || 90))
  });
  return dataUrl.replace(/^data:image\/\w+;base64,/, "");
}

async function captureVisibleWithRetry(windowId, quality, retries = 4) {
  for (let i = 0; i <= retries; i++) {
    await new Promise((r) => setTimeout(r, 500 + i * 200));
    const data = await captureVisibleTabJpeg(windowId, quality);
    if (!(await isMostlyBlack(data))) return data;
  }
  throw new Error("截图失败（黑屏），请确保标签页可见后重试");
}

async function captureViaDebuggerWithSize(tabId, config, captureSize) {
  const quality = Math.min(100, Math.max(50, config.imageQuality || 90));
  const w = Math.round(captureSize.width);
  let h = Math.round(captureSize.height);

  await attachDebugger(tabId);
  try {
    await sendDebuggerCommand(tabId, "Emulation.setDeviceMetricsOverride", {
      width: w,
      height: h,
      deviceScaleFactor: 1,
      mobile: false,
      screenWidth: w,
      screenHeight: h
    });
    await new Promise((r) => setTimeout(r, 1000));

    const metrics = await sendDebuggerCommand(tabId, "Page.getLayoutMetrics");
    h = Math.max(h, Math.ceil(metrics.cssContentSize?.height || metrics.contentSize?.height || h));

    if (h > captureSize.height) {
      await sendDebuggerCommand(tabId, "Emulation.setDeviceMetricsOverride", {
        width: w,
        height: h,
        deviceScaleFactor: 1,
        mobile: false,
        screenWidth: w,
        screenHeight: h
      });
      await new Promise((r) => setTimeout(r, 600));
    }

    const shot = await sendDebuggerCommand(tabId, "Page.captureScreenshot", {
      format: "jpeg",
      quality,
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: w, height: h, scale: 1 },
      fromSurface: true
    });

    if (await isMostlyBlack(shot.data)) {
      throw new Error("debugger 截图黑屏");
    }

    return { data: shot.data, width: w, height: h };
  } finally {
    try {
      await sendDebuggerCommand(tabId, "Emulation.clearDeviceMetricsOverride");
    } catch {
      // ignore
    }
    await detachDebugger(tabId);
  }
}

async function captureExpandedScrollContainer(tabId, config) {
  const selector = config.scrollSelector || '[id$="--page-opwrapper"]';
  const dims = await runPageScript(
    tabId,
    (sel) => window.autoPrintExpandScrollContainer(sel),
    [selector]
  );

  if (!dims) throw new Error("未找到滚动容器");
  if (dims.height <= dims.viewportHeight + 20 && dims.maxScrollTop > 20) {
    throw new Error("展开后高度未增加");
  }

  await new Promise((r) => setTimeout(r, 800));

  try {
    const result = await captureViaDebuggerWithSize(tabId, config, dims);
    if (result.height <= dims.viewportHeight + 15 && dims.maxScrollTop > 15) {
      throw new Error("截图高度仍等于视口");
    }
    return result;
  } finally {
    await runPageScript(tabId, () => window.autoPrintRestoreScrollContainerExpand());
  }
}

async function captureInnerScrollStitch(tabId, config, target) {
  const preloaded = await runPageScript(tabId, () => window.autoPrintPreloadScroller());
  if (preloaded) target = { ...target, ...preloaded };

  const maxScrollTop =
    target.maxScrollTop ?? Math.max(0, target.scrollHeight - target.clientHeight);
  const positions = buildInnerScrollPositions(target.clientHeight, maxScrollTop);
  const quality = config.imageQuality || 90;
  const shots = [];

  await attachDebugger(tabId);
  try {
    for (const scrollTop of positions) {
      await runPageScript(tabId, (top) => window.autoPrintScrollInner(top), [scrollTop]);
      await new Promise((r) => setTimeout(r, 900));

      const shot = await sendDebuggerCommand(tabId, "Page.captureScreenshot", {
        format: "jpeg",
        quality: Math.min(100, Math.max(50, quality)),
        fromSurface: true
      });
      if (await isMostlyBlack(shot.data)) throw new Error("截图黑屏");
      shots.push({ data: shot.data, scrollTop });
    }

    if (shots.length <= 1) throw new Error("仅 1 帧");
    const head = shots[0].data.slice(0, 400);
    if (shots.every((s) => s.data.slice(0, 400) === head)) {
      throw new Error("滚动无效，各帧相同");
    }

    return stitchScrollStrips(shots, target, quality);
  } finally {
    await detachDebugger(tabId);
  }
}

async function captureWindowScrollStitch(tabId, windowId, config, pageInfo) {
  const { width, height, documentHeight } = pageInfo;
  const positions = buildScrollPositions(height, documentHeight);
  const shots = [];

  for (const scrollY of positions) {
    await runPageScript(tabId, (y) => window.autoPrintScrollWindow(y), [scrollY]);
    await new Promise((r) => setTimeout(r, 500));
    const data = await captureVisibleWithRetry(windowId, config.imageQuality);
    shots.push({ data, scrollY });
  }

  if (shots.length === 1) {
    return { data: shots[0].data, width, height: documentHeight };
  }

  return stitchVerticalCaptures(shots, width, documentHeight, config.imageQuality);
}

async function captureFullPageScreenshot(tabId, windowId, config) {
  await ensureScrollCaptureScript(tabId);
  const selector = config.scrollSelector || '[id$="--page-opwrapper"]';

  try {
    try {
      return await captureExpandedScrollContainer(tabId, config);
    } catch (err) {
      console.warn("[auto-print] 展开截图:", err.message);
    }

    const target = await runPageScript(
      tabId,
      (sel) => window.autoPrintPrepareScroller(sel),
      [selector]
    );

    if (target?.maxScrollTop > 10) {
      try {
        return await captureInnerScrollStitch(tabId, config, target);
      } catch (err) {
        console.warn("[auto-print] 滚动拼接:", err.message);
      }
    }

    const pageInfo = await getPageCaptureInfo(tabId);
    if (pageInfo.documentHeight > pageInfo.height + 15) {
      return captureWindowScrollStitch(tabId, windowId, config, pageInfo);
    }

    const data = await captureVisibleWithRetry(windowId, config.imageQuality);
    return { data, width: pageInfo.width, height: pageInfo.height };
  } finally {
    try {
      await runPageScript(tabId, () => window.autoPrintRestoreAll?.());
    } catch {
      // tab closed
    }
  }
}

async function exportViaScreenshot(tabId, config, filename, meta) {
  const tab = await chrome.tabs.get(tabId);
  const { data, width, height } = await captureFullPageScreenshot(
    tabId,
    tab.windowId,
    config
  );
  const pdfData = jpegToPdfBase64(data, width, height);
  await downloadPdf(pdfData, filename);
  return { tabId, filename, success: true, ...meta };
}

async function exportViaPrint(tabId, config, filename, meta) {
  const { width, height } = await getLayoutSize(tabId);
  const printParams = {
    printBackground: config.printBackground,
    landscape: config.landscape,
    paperWidth: pixelsToInches(width),
    paperHeight: pixelsToInches(height),
    marginTop: 0,
    marginBottom: 0,
    marginLeft: 0,
    marginRight: 0,
    scale: config.scale,
    preferCSSPageSize: false,
    displayHeaderFooter: false
  };
  const pdfData = await printTabToPdf(tabId, printParams);
  await downloadPdf(pdfData, filename);
  return { tabId, filename, success: true, ...meta };
}

function printTabToPdf(tabId, printParams) {
  return new Promise((resolve, reject) => {
    chrome.debugger.sendCommand({ tabId }, "Page.printToPDF", printParams, (result) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (!result || !result.data) {
        reject(new Error("PDF 生成失败"));
        return;
      }
      resolve(result.data);
    });
  });
}

async function downloadPdf(base64Data, filename) {
  const url = `data:application/pdf;base64,${base64Data}`;
  const downloadId = await chrome.downloads.download({
    url,
    filename,
    saveAs: false
  });
  return downloadId;
}

async function exportTabToPdf(tabId, usedFilenames = null) {
  const config = await getConfig();
  const tab = await waitForTabComplete(tabId);

  const rawValue = await extractFilenameFromTab(tabId, config);
  const { value: fieldValue, usedFallback } = resolveFilenameValue(rawValue, config, tab);

  const filename = usedFilenames
    ? resolveUniqueFilename(config.filenameTemplate, fieldValue, tab, usedFilenames)
    : buildFilename(config.filenameTemplate, fieldValue, tab);
  const meta = { usedFallback };

  await chrome.tabs.update(tabId, { active: true });
  const activeTab = await chrome.tabs.get(tabId);
  await chrome.windows.update(activeTab.windowId, { focused: true });
  await new Promise((r) => setTimeout(r, 600));

  if (config.captureMode === "print") {
    await attachDebugger(tabId);
    try {
      return await exportViaPrint(tabId, config, filename, meta);
    } finally {
      await detachDebugger(tabId);
    }
  }

  return await exportViaScreenshot(tabId, config, filename, meta);
}

async function exportTabs(tabIds) {
  const results = [];
  const usedFilenames = new Set();

  for (let i = 0; i < tabIds.length; i++) {
    const tabId = tabIds[i];
    try {
      const result = await exportTabToPdf(tabId, usedFilenames);
      results.push(result);
    } catch (err) {
      results.push({
        tabId,
        success: false,
        error: err.message || String(err)
      });
    }

    if (i < tabIds.length - 1) {
      await new Promise((r) => setTimeout(r, 400));
    }
  }

  const ok = results.filter((r) => r.success).length;
  const fail = results.length - ok;
  try {
    chrome.notifications.create(`export-${Date.now()}`, {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: "Auto Print 导出完成",
      message:
        fail === 0
          ? `成功导出 ${ok} 个 PDF`
          : `成功 ${ok} 个，失败 ${fail} 个。请打开扩展 Service Worker 控制台查看详情。`
    });
  } catch {
    // notifications unavailable
  }

  return results;
}

async function getMatchingTabs() {
  const config = await getConfig();
  const tabs = await chrome.tabs.query({ currentWindow: true });
  return tabs.filter(
    (tab) =>
      tab.url &&
      !tab.url.startsWith("chrome://") &&
      !tab.url.startsWith("chrome-extension://") &&
      urlMatchesPattern(tab.url, config.urlPattern)
  );
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    try {
      if (message.type === "GET_MATCHING_TABS") {
        const tabs = await getMatchingTabs();
        sendResponse({ ok: true, tabs });
        return;
      }
      if (message.type === "EXPORT_TABS") {
        const results = await exportTabs(message.tabIds || []);
        sendResponse({ ok: true, results });
        return;
      }
      if (message.type === "GET_CONFIG") {
        sendResponse({ ok: true, config: await getConfig() });
        return;
      }
      sendResponse({ ok: false, error: "未知消息类型" });
    } catch (err) {
      sendResponse({ ok: false, error: err.message || String(err) });
    }
  })();
  return true;
});
