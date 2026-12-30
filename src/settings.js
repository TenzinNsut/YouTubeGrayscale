(function (globalScope) {
  "use strict";

  const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    thumbnails: true,
    hoverReveal: false,
    videos: false,
    shorts: true,
    intensity: 100
  });

  const BOOLEAN_KEYS = ["enabled", "thumbnails", "hoverReveal", "videos", "shorts"];

  function clampIntensity(value) {
    const parsed = typeof value === "string" && value.trim() !== ""
      ? Number(value)
      : value;
    if (typeof parsed !== "number" || !Number.isFinite(parsed)) {
      return DEFAULT_SETTINGS.intensity;
    }
    return Math.round(Math.min(100, Math.max(0, parsed)));
  }

  function sanitizeSettings(raw) {
    const source = raw && typeof raw === "object" ? raw : {};
    const sanitized = {
      enabled: typeof source.enabled === "boolean" ? source.enabled : DEFAULT_SETTINGS.enabled,
      thumbnails: typeof source.thumbnails === "boolean" ? source.thumbnails : DEFAULT_SETTINGS.thumbnails,
      hoverReveal: typeof source.hoverReveal === "boolean" ? source.hoverReveal : DEFAULT_SETTINGS.hoverReveal,
      videos: typeof source.videos === "boolean" ? source.videos : DEFAULT_SETTINGS.videos,
      shorts: typeof source.shorts === "boolean" ? source.shorts : DEFAULT_SETTINGS.shorts,
      intensity: clampIntensity(source.intensity)
    };
    return sanitized;
  }

  function applySettingsToRoot(root, rawSettings) {
    if (!root || typeof root.setAttribute !== "function") {
      return sanitizeSettings(rawSettings);
    }
    const settings = sanitizeSettings(rawSettings);
    root.setAttribute("data-ytgs-enabled", String(settings.enabled));
    root.setAttribute("data-ytgs-thumbnails", String(settings.thumbnails));
    root.setAttribute("data-ytgs-hover-reveal", String(settings.hoverReveal));
    root.setAttribute("data-ytgs-videos", String(settings.videos));
    root.setAttribute("data-ytgs-shorts", String(settings.shorts));
    if (root.style && typeof root.style.setProperty === "function") {
      root.style.setProperty("--ytgs-intensity", `${settings.intensity}%`);
    }
    return settings;
  }

  function formatStatus(rawSettings) {
    const settings = sanitizeSettings(rawSettings);
    if (!settings.enabled) {
      return "Paused";
    }
    const active = [];
    if (settings.thumbnails) active.push("Thumbnails");
    if (settings.videos) active.push("Videos");
    if (settings.shorts) active.push("Shorts");
    if (active.length === 0) {
      return "No targets selected";
    }
    return `${active.join(", ")} \u00b7 ${settings.intensity}%`;
  }

  function getStorageArea() {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
      return chrome.storage.sync;
    }
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      return chrome.storage.local;
    }
    return null;
  }

  function loadSettings() {
    const area = getStorageArea();
    if (!area) {
      return Promise.resolve({ ...DEFAULT_SETTINGS });
    }
    return new Promise((resolve) => {
      area.get(DEFAULT_SETTINGS, (stored) => {
        if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError) {
          resolve({ ...DEFAULT_SETTINGS });
          return;
        }
        resolve(sanitizeSettings(stored));
      });
    });
  }

  function saveSettings(partial) {
    const area = getStorageArea();
    if (!area) {
      return Promise.resolve(sanitizeSettings(partial));
    }
    const payload = {};
    if (partial && typeof partial === "object") {
      for (const key of BOOLEAN_KEYS) {
        if (typeof partial[key] === "boolean") {
          payload[key] = partial[key];
        }
      }
      if (Object.prototype.hasOwnProperty.call(partial, "intensity")) {
        payload.intensity = clampIntensity(partial.intensity);
      }
    }
    return new Promise((resolve, reject) => {
      area.set(payload, () => {
        if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        resolve(payload);
      });
    });
  }

  function mergeStorageChanges(current, changes) {
    const next = { ...sanitizeSettings(current) };
    if (changes && typeof changes === "object") {
      for (const key of Object.keys(DEFAULT_SETTINGS)) {
        if (Object.prototype.hasOwnProperty.call(changes, key)) {
          const change = changes[key];
          next[key] = change && change.newValue !== undefined
            ? change.newValue
            : DEFAULT_SETTINGS[key];
        }
      }
    }
    return sanitizeSettings(next);
  }

  const api = Object.freeze({
    DEFAULT_SETTINGS,
    clampIntensity,
    sanitizeSettings,
    applySettingsToRoot,
    formatStatus,
    loadSettings,
    saveSettings,
    mergeStorageChanges
  });

  globalScope.YTGS = api;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
