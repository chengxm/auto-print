window.autoPrintScrollWindow = function autoPrintScrollWindow(y) {
  window.scrollTo(0, y);
  document.documentElement.scrollTop = y;
  document.body.scrollTop = y;
};

function autoPrintMeasureActualScroll(el) {
  if (!(el instanceof HTMLElement)) return null;
  const saved = el.scrollTop;
  el.scrollTop = 0;
  void el.offsetHeight;
  el.scrollTop = 0x7fffffff;
  void el.offsetHeight;
  const maxScrollTop = el.scrollTop;
  el.scrollTop = saved;
  return {
    maxScrollTop,
    clientHeight: el.clientHeight,
    actualScrollHeight: maxScrollTop + el.clientHeight,
    overflow: maxScrollTop
  };
}

function autoPrintCssTarget(el) {
  if (el.id) {
    return `[id="${el.id.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"]`;
  }
  return '[data-auto-print-scroller="1"]';
}

function autoPrintScrollThrough(el) {
  const step = Math.max(80, Math.floor(el.clientHeight * 0.85));
  let lastTop = -1;
  for (let t = 0; t < 50000; t += step) {
    el.scrollTop = t;
    void el.offsetHeight;
    if (el.scrollTop === lastTop && t > 0) break;
    lastTop = el.scrollTop;
  }
}

function autoPrintBuildScrollerResult(el) {
  document.querySelectorAll("[data-auto-print-scroller]").forEach((n) => {
    delete n.dataset.autoPrintScroller;
  });
  el.dataset.autoPrintScroller = "1";
  el.scrollTop = 0;

  const measured = autoPrintMeasureActualScroll(el);
  const rect = el.getBoundingClientRect();

  return {
    scrollHeight: measured?.actualScrollHeight || el.scrollHeight,
    clientHeight: el.clientHeight,
    maxScrollTop: measured?.maxScrollTop || Math.max(0, el.scrollHeight - el.clientHeight),
    overflow: measured?.overflow ?? el.scrollHeight - el.clientHeight,
    top: rect.top,
    left: rect.left,
    width: rect.width,
    height: rect.height,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight
  };
}

window.autoPrintPrepareScroller = function autoPrintPrepareScroller(customSelector) {
  window.autoPrintScrollWindow(0);
  const sel = customSelector?.trim() || '[id$="--page-opwrapper"]';
  const el = window.autoPrintResolveElement(sel);
  if (!(el instanceof HTMLElement)) return null;

  el.dataset.autoPrintScroller = "1";
  autoPrintScrollThrough(el);
  el.scrollTop = 0;
  void el.offsetHeight;

  const measured = autoPrintMeasureActualScroll(el);
  if (measured.maxScrollTop <= 3) return null;
  return autoPrintBuildScrollerResult(el);
};

window.autoPrintPreloadScroller = function autoPrintPreloadScroller() {
  const el = document.querySelector('[data-auto-print-scroller="1"]');
  if (!el) return null;
  autoPrintScrollThrough(el);
  el.scrollTop = 0;
  return autoPrintBuildScrollerResult(el);
};

window.autoPrintExpandScrollContainer = function autoPrintExpandScrollContainer(customSelector) {
  window.autoPrintScrollWindow(0);
  window.__autoPrintScrollExpandBackup = { nodes: [], styleEl: null };

  const sel = customSelector?.trim() || '[id$="--page-opwrapper"]';
  const el = window.autoPrintResolveElement(sel);
  if (!el) return null;

  el.dataset.autoPrintScroller = "1";
  el.scrollTop = 0;
  autoPrintScrollThrough(el);
  el.scrollTop = 0;

  const measured = autoPrintMeasureActualScroll(el);
  const contentHeight = measured?.actualScrollHeight || el.scrollHeight;
  const cssTarget = autoPrintCssTarget(el);

  const style = document.createElement("style");
  style.id = "auto-print-scroll-expand";
  style.textContent = `
    html, body {
      overflow: visible !important;
      height: auto !important;
      max-height: none !important;
    }
    ${cssTarget} {
      overflow: visible !important;
      height: auto !important;
      max-height: none !important;
      min-height: ${contentHeight}px !important;
    }
    *::-webkit-scrollbar { display: none !important; width: 0 !important; height: 0 !important; }
  `;
  document.head.appendChild(style);
  window.__autoPrintScrollExpandBackup.styleEl = style;

  let node = el;
  while (node && node !== document.documentElement) {
    window.__autoPrintScrollExpandBackup.nodes.push({
      el: node,
      cssText: node.style.cssText
    });
    node.style.setProperty("overflow", "visible", "important");
    node.style.setProperty("overflow-y", "visible", "important");
    node.style.setProperty("max-height", "none", "important");
    if (node !== el) node.style.setProperty("height", "auto", "important");
    node = node.parentElement;
  }

  el.style.setProperty("overflow", "visible", "important");
  el.style.setProperty("height", "auto", "important");
  el.style.setProperty("max-height", "none", "important");
  el.style.setProperty("min-height", contentHeight + "px", "important");
  void document.body.offsetHeight;

  let maxBottom = window.innerHeight;
  for (const n of document.querySelectorAll("body, body *")) {
    const r = n.getBoundingClientRect();
    if (r.height > 0 && r.width > 0) maxBottom = Math.max(maxBottom, r.bottom);
  }

  const rect = el.getBoundingClientRect();
  return {
    width: window.innerWidth,
    height: Math.ceil(
      Math.max(maxBottom, rect.bottom, contentHeight + Math.max(0, rect.top), window.innerHeight)
    ),
    contentHeight,
    maxScrollTop: measured?.maxScrollTop || 0,
    clientHeight: el.clientHeight,
    viewportHeight: window.innerHeight
  };
};

window.autoPrintRestoreScrollContainerExpand = function autoPrintRestoreScrollContainerExpand() {
  const backup = window.__autoPrintScrollExpandBackup;
  if (backup) {
    for (const item of backup.nodes || []) {
      item.el.style.cssText = item.cssText;
    }
    backup.styleEl?.remove();
    delete window.__autoPrintScrollExpandBackup;
  }
  const el = document.querySelector('[data-auto-print-scroller="1"]');
  if (el) {
    el.scrollTop = 0;
    delete el.dataset.autoPrintScroller;
  }
  window.autoPrintScrollWindow(0);
};

window.autoPrintScrollInner = function autoPrintScrollInner(scrollTop) {
  const el = document.querySelector('[data-auto-print-scroller="1"]');
  if (!el) return 0;
  el.scrollTop = scrollTop;
  if (typeof el.scrollTo === "function") {
    try {
      el.scrollTo({ top: scrollTop, behavior: "instant" });
    } catch {
      el.scrollTo(0, scrollTop);
    }
  }
  void el.offsetHeight;
  return el.scrollTop;
};

window.autoPrintMeasureCaptureSize = function autoPrintMeasureCaptureSize() {
  let maxBottom = window.innerHeight;
  for (const el of document.querySelectorAll("body *")) {
    const r = el.getBoundingClientRect();
    if (r.height > 0) maxBottom = Math.max(maxBottom, r.bottom + window.scrollY);
  }
  return {
    width: window.innerWidth,
    height: Math.ceil(Math.max(maxBottom, document.documentElement.scrollHeight))
  };
};

window.autoPrintRestoreAll = function autoPrintRestoreAll() {
  window.autoPrintRestoreScrollContainerExpand();
};

window.autoPrintResolveElement = function autoPrintResolveElement(selector) {
  if (!selector || !selector.trim()) return null;
  const raw = selector.trim();

  function tryQuery(doc, sel) {
    try {
      return doc.querySelector(sel);
    } catch {
      return null;
    }
  }

  function resolveInDocument(doc) {
    let el = tryQuery(doc, raw);
    if (el) return el;
    if (!raw.startsWith("#") && !raw.startsWith(".") && !raw.includes(" ")) {
      el = doc.getElementById(raw);
      if (el) return el;
      el = tryQuery(doc, `#${CSS.escape(raw)}`);
      if (el) return el;
      el = tryQuery(doc, `[id="${raw.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"]`);
      if (el) return el;
    }
    return null;
  }

  let el = resolveInDocument(document);
  if (el) return el;
  for (const frame of document.querySelectorAll("iframe")) {
    try {
      if (frame.contentDocument) {
        el = resolveInDocument(frame.contentDocument);
        if (el) return el;
      }
    } catch {
      // cross-origin
    }
  }
  return null;
};

window.autoPrintExtractValue = function autoPrintExtractValue(mode, selector, label, attribute) {
  function cleanValue(raw) {
    if (!raw) return "";
    return raw.replace(/\s+/g, " ").trim();
  }

  function extractBySelector(sel, attr) {
    const el = window.autoPrintResolveElement(sel);
    if (!el) return null;
    if (attr === "text") return cleanValue(el.textContent);
    if (attr === "html") return (el.innerHTML || "").trim();
    return el.getAttribute(attr) || cleanValue(el.textContent);
  }

  if (selector?.trim()) {
    const v = extractBySelector(selector, attribute);
    if (v) return v;
  }
  if (mode === "label" && label?.trim()) {
    const el = window.autoPrintResolveElement(`[id*="btpTicketNumber"]`);
    if (el) return cleanValue(el.textContent);
  }
  return cleanValue(document.title) || null;
};

window.autoPrintGetPageInfo = function autoPrintGetPageInfo() {
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    documentHeight: window.autoPrintMeasureCaptureSize().height
  };
};
