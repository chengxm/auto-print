const form = document.getElementById("configForm");
const saveStatus = document.getElementById("saveStatus");
const extractionModeEl = document.getElementById("extractionMode");
const labelFieldsEl = document.getElementById("labelFields");
const cssFieldsEl = document.getElementById("cssFields");

const fields = [
  "urlPattern",
  "extractionMode",
  "filenameSelector",
  "filenameLabel",
  "filenameAttribute",
  "filenameTemplate",
  "scrollSelector",
  "captureMode",
  "imageQuality"
];

function updateExtractionModeUI() {
  const isLabel = extractionModeEl.value === "label";
  labelFieldsEl.classList.toggle("hidden", !isLabel);
  cssFieldsEl.classList.toggle("hidden", isLabel);
}

async function loadConfig() {
  const res = await chrome.runtime.sendMessage({ type: "GET_CONFIG" });
  if (!res.ok) return;
  const config = res.config;

  for (const key of fields) {
    const el = document.getElementById(key);
    if (!el) continue;
    if (el.type === "checkbox") {
      el.checked = Boolean(config[key]);
    } else {
      el.value = config[key] ?? el.value;
    }
  }

  updateExtractionModeUI();
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  saveStatus.textContent = "";

  const config = {};
  for (const key of fields) {
    const el = document.getElementById(key);
    if (!el) continue;
    if (el.type === "checkbox") {
      config[key] = el.checked;
    } else if (el.type === "number") {
      config[key] = Number(el.value);
    } else {
      config[key] = el.value.trim();
    }
  }

  await chrome.storage.sync.set({ config });
  saveStatus.textContent = "已保存";
  setTimeout(() => {
    saveStatus.textContent = "";
  }, 2000);
});

extractionModeEl.addEventListener("change", updateExtractionModeUI);
loadConfig();
