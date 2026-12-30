(function () {
  "use strict";

  const YTGS = globalThis.YTGS;
  if (!YTGS) {
    return;
  }

  let currentSettings = { ...YTGS.DEFAULT_SETTINGS };

  function apply(settings) {
    currentSettings = YTGS.applySettingsToRoot(document.documentElement, settings);
  }

  // Initial load at document_start to minimize flash of unfiltered thumbnails.
  YTGS.loadSettings().then(apply);

  // Live sync across all open YouTube tabs when settings change in popup or another tab.
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "sync" && areaName !== "local") {
        return;
      }
      apply(YTGS.mergeStorageChanges(currentSettings, changes));
    });
  }
})();
