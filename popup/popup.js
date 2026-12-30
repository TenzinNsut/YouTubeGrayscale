(function () {
  "use strict";

  const YTGS = globalThis.YTGS;
  if (!YTGS) {
    return;
  }

  const els = {
    headerState: document.getElementById("headerState"),
    enabled: document.getElementById("toggle-enabled"),
    nestedControls: document.getElementById("nested-controls"),
    thumbnails: document.getElementById("toggle-thumbnails"),
    hoverRevealRow: document.getElementById("row-hover-reveal"),
    hoverReveal: document.getElementById("toggle-hover-reveal"),
    videos: document.getElementById("toggle-videos"),
    shorts: document.getElementById("toggle-shorts"),
    intensitySection: document.getElementById("intensity-section"),
    intensity: document.getElementById("range-intensity"),
    intensityValue: document.getElementById("intensity-value"),
    statusText: document.getElementById("status-text"),
    resetBtn: document.getElementById("btn-reset")
  };

  let state = { ...YTGS.DEFAULT_SETTINGS };
  let intensityTimer = null;

  function render(nextState) {
    state = YTGS.sanitizeSettings(nextState);

    els.enabled.checked = state.enabled;
    els.enabled.setAttribute("aria-expanded", String(state.enabled));
    els.headerState.textContent = state.enabled ? "Active" : "Off";

    els.thumbnails.checked = state.thumbnails;
    els.hoverReveal.checked = state.hoverReveal;
    els.videos.checked = state.videos;
    els.shorts.checked = state.shorts;

    els.intensity.value = String(state.intensity);
    els.intensityValue.textContent = `${state.intensity}%`;

    // Master disabling preserves child toggle values.
    const masterOff = !state.enabled;
    els.nestedControls.disabled = masterOff;
    els.nestedControls.classList.toggle("is-disabled", masterOff);
    els.nestedControls.setAttribute("aria-disabled", String(masterOff));

    // Hover-to-reveal applies to both Thumbnails and Shorts cards.
    const hoverDisabled = masterOff || (!state.thumbnails && !state.shorts);
    els.hoverReveal.disabled = hoverDisabled;
    els.hoverRevealRow.classList.toggle("is-sub-disabled", hoverDisabled);
    els.hoverRevealRow.setAttribute("aria-disabled", String(hoverDisabled));

    // Intensity slider disables when no targets are active.
    const noTargets = !state.thumbnails && !state.videos && !state.shorts;
    const intensityDisabled = masterOff || noTargets;
    els.intensity.disabled = intensityDisabled;
    els.intensitySection.classList.toggle("is-sub-disabled", !masterOff && noTargets);
    els.intensitySection.setAttribute("aria-disabled", String(intensityDisabled));

    els.statusText.textContent = YTGS.formatStatus(state);
  }

  function updateSetting(partial) {
    const next = YTGS.sanitizeSettings({ ...state, ...partial });
    render(next);
    YTGS.saveSettings(partial).catch(() => {
      // Keep UI responsive; storage errors will reconcile on next popup open.
    });
  }

  function scheduleIntensitySave(value) {
    const clamped = YTGS.clampIntensity(value);
    state = { ...state, intensity: clamped };
    els.intensityValue.textContent = `${clamped}%`;
    els.statusText.textContent = YTGS.formatStatus(state);

    if (intensityTimer !== null) {
      clearTimeout(intensityTimer);
    }
    intensityTimer = setTimeout(() => {
      intensityTimer = null;
      YTGS.saveSettings({ intensity: clamped }).catch(() => {});
    }, 50);
  }

  els.enabled.addEventListener("change", () => {
    updateSetting({ enabled: els.enabled.checked });
  });

  els.thumbnails.addEventListener("change", () => {
    updateSetting({ thumbnails: els.thumbnails.checked });
  });

  els.hoverReveal.addEventListener("change", () => {
    updateSetting({ hoverReveal: els.hoverReveal.checked });
  });

  els.videos.addEventListener("change", () => {
    updateSetting({ videos: els.videos.checked });
  });

  els.shorts.addEventListener("change", () => {
    updateSetting({ shorts: els.shorts.checked });
  });

  els.intensity.addEventListener("input", () => {
    scheduleIntensitySave(els.intensity.value);
  });

  els.intensity.addEventListener("change", () => {
    if (intensityTimer !== null) {
      clearTimeout(intensityTimer);
      intensityTimer = null;
    }
    updateSetting({ intensity: YTGS.clampIntensity(els.intensity.value) });
  });

  els.resetBtn.addEventListener("click", () => {
    if (intensityTimer !== null) {
      clearTimeout(intensityTimer);
      intensityTimer = null;
    }
    updateSetting({ ...YTGS.DEFAULT_SETTINGS });
  });

  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "sync" && areaName !== "local") {
        return;
      }
      render(YTGS.mergeStorageChanges(state, changes));
    });
  }

  YTGS.loadSettings().then(render);
})();
