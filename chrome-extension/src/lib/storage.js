// ── Chrome Storage Utility ──
// Uses chrome.storage.local for persistent settings

const STORAGE_KEY = 'bce-settings';
const AI_KEY = 'bce-ai-key';

export async function loadSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEY, AI_KEY], (result) => {
      const settings = result[STORAGE_KEY] || {};
      const aiKey = result[AI_KEY] || '';
      resolve({ ...settings, geminiApiKey: aiKey });
    });
  });
}

export async function saveSettings(opts) {
  return new Promise((resolve) => {
    const { geminiApiKey, ...rest } = opts;
    const items = { [STORAGE_KEY]: rest };
    if (geminiApiKey !== undefined) {
      items[AI_KEY] = geminiApiKey;
    }
    chrome.storage.local.set(items, resolve);
  });
}
