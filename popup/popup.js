const tabListEl = document.getElementById("tabList");
const emptyStateEl = document.getElementById("emptyState");
const exportBtn = document.getElementById("exportBtn");
const refreshBtn = document.getElementById("refreshBtn");
const selectAllEl = document.getElementById("selectAll");
const statusEl = document.getElementById("status");
const configHintEl = document.getElementById("configHint");

let tabs = [];

function openOptions(e) {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
}

document.getElementById("openOptions").addEventListener("click", openOptions);
document.getElementById("openOptions2").addEventListener("click", openOptions);

function setStatus(text, type = "") {
  statusEl.textContent = text;
  statusEl.className = `status ${type}`.trim();
}

function getSelectedTabIds() {
  return [...tabListEl.querySelectorAll('input[type="checkbox"]:checked')].map(
    (el) => Number(el.dataset.tabId)
  );
}

function updateExportButton() {
  const selected = getSelectedTabIds();
  exportBtn.disabled = selected.length === 0;
  selectAllEl.checked = selected.length === tabs.length && tabs.length > 0;
  selectAllEl.indeterminate =
    selected.length > 0 && selected.length < tabs.length;
}

function renderTabs(list) {
  tabs = list;
  tabListEl.innerHTML = "";

  if (list.length === 0) {
    emptyStateEl.classList.remove("hidden");
    tabListEl.classList.add("hidden");
    exportBtn.disabled = true;
    return;
  }

  emptyStateEl.classList.add("hidden");
  tabListEl.classList.remove("hidden");

  for (const tab of list) {
    const li = document.createElement("li");
    li.className = "tab-item";
    li.innerHTML = `
      <input type="checkbox" data-tab-id="${tab.id}" checked />
      <div class="tab-info">
        <div class="tab-title">${escapeHtml(tab.title || "无标题")}</div>
        <div class="tab-url">${escapeHtml(tab.url || "")}</div>
      </div>
    `;
    li.addEventListener("click", (e) => {
      if (e.target.tagName !== "INPUT") {
        const cb = li.querySelector("input");
        cb.checked = !cb.checked;
        updateExportButton();
      }
    });
    tabListEl.appendChild(li);
  }

  tabListEl.querySelectorAll("input").forEach((cb) => {
    cb.addEventListener("change", updateExportButton);
  });
  updateExportButton();
}

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function loadTabs() {
  setStatus("正在扫描标签页…");
  const [{ ok, tabs: list, error }, configRes] = await Promise.all([
    chrome.runtime.sendMessage({ type: "GET_MATCHING_TABS" }),
    chrome.runtime.sendMessage({ type: "GET_CONFIG" })
  ]);

  if (!ok) {
    setStatus(error || "加载失败", "error");
    return;
  }

  const config = configRes.config || {};
  const needsConfig =
    config.extractionMode === "label"
      ? !config.filenameLabel?.trim()
      : !config.filenameSelector?.trim();
  configHintEl.classList.toggle("hidden", !needsConfig);

  renderTabs(list);
  setStatus(`找到 ${list.length} 个匹配的标签页`);
}

selectAllEl.addEventListener("change", () => {
  tabListEl.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
    cb.checked = selectAllEl.checked;
  });
  updateExportButton();
});

refreshBtn.addEventListener("click", loadTabs);

exportBtn.addEventListener("click", async () => {
  const tabIds = getSelectedTabIds();
  if (tabIds.length === 0) return;

  exportBtn.disabled = true;
  refreshBtn.disabled = true;

  if (tabIds[0]) {
    try {
      await chrome.tabs.update(tabIds[0], { active: true });
    } catch {
      // ignore
    }
  }

  chrome.runtime.sendMessage({ type: "EXPORT_TABS", tabIds });
  window.close();
});

loadTabs();
