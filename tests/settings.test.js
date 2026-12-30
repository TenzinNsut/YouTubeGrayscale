"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const YTGS = require("../src/settings.js");
const ROOT = path.resolve(__dirname, "..");

function createMockRoot() {
  const attrs = new Map();
  const styles = new Map();
  return {
    attrs,
    styles,
    setAttribute(name, value) {
      attrs.set(name, value);
    },
    style: {
      setProperty(name, value) {
        styles.set(name, value);
      }
    }
  };
}

function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  // PNG 8-byte signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(buf.length >= 24, `PNG too small: ${filePath}`);
  assert.ok(buf.subarray(0, 8).equals(signature), `Invalid PNG signature: ${filePath}`);
  assert.equal(buf.toString("ascii", 12, 16), "IHDR", `Missing IHDR chunk: ${filePath}`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20)
  };
}

test("DEFAULT_SETTINGS match expected defaults", () => {
  assert.deepEqual(YTGS.DEFAULT_SETTINGS, {
    enabled: true,
    thumbnails: true,
    hoverReveal: false,
    videos: false,
    shorts: true,
    intensity: 100
  });
});

test("sanitizeSettings handles partial, malformed, and out-of-range inputs", () => {
  assert.deepEqual(YTGS.sanitizeSettings(null), YTGS.DEFAULT_SETTINGS);
  assert.deepEqual(YTGS.sanitizeSettings(undefined), YTGS.DEFAULT_SETTINGS);

  const partial = YTGS.sanitizeSettings({ videos: true, intensity: 45 });
  assert.equal(partial.enabled, true);
  assert.equal(partial.thumbnails, true);
  assert.equal(partial.hoverReveal, false);
  assert.equal(partial.videos, true);
  assert.equal(partial.shorts, true);
  assert.equal(partial.intensity, 45);

  // Coercion safety: non-booleans fall back to defaults
  const badTypes = YTGS.sanitizeSettings({
    enabled: "false",
    thumbnails: 0,
    hoverReveal: "yes",
    videos: null,
    shorts: {},
    intensity: "not-a-number"
  });
  assert.deepEqual(badTypes, YTGS.DEFAULT_SETTINGS);

  // Clamping & rounding
  assert.equal(YTGS.sanitizeSettings({ intensity: -20 }).intensity, 0);
  assert.equal(YTGS.sanitizeSettings({ intensity: 150 }).intensity, 100);
  assert.equal(YTGS.sanitizeSettings({ intensity: 63.6 }).intensity, 64);
  assert.equal(YTGS.sanitizeSettings({ intensity: "25" }).intensity, 25);
  assert.equal(YTGS.sanitizeSettings({ intensity: NaN }).intensity, 100);
  assert.equal(YTGS.sanitizeSettings({ intensity: Infinity }).intensity, 100);
  assert.equal(YTGS.sanitizeSettings({ intensity: "" }).intensity, 100);
});

test("applySettingsToRoot sets expected data attributes and CSS variable", () => {
  const root = createMockRoot();
  YTGS.applySettingsToRoot(root, {
    enabled: true,
    thumbnails: true,
    hoverReveal: true,
    videos: false,
    shorts: true,
    intensity: 72
  });

  assert.equal(root.attrs.get("data-ytgs-enabled"), "true");
  assert.equal(root.attrs.get("data-ytgs-thumbnails"), "true");
  assert.equal(root.attrs.get("data-ytgs-hover-reveal"), "true");
  assert.equal(root.attrs.get("data-ytgs-videos"), "false");
  assert.equal(root.attrs.get("data-ytgs-shorts"), "true");
  assert.equal(root.styles.get("--ytgs-intensity"), "72%");
});

test("formatStatus describes active and disabled states cleanly", () => {
  assert.equal(YTGS.formatStatus({ enabled: false }), "Paused");
  assert.equal(
    YTGS.formatStatus({ enabled: true, thumbnails: false, videos: false, shorts: false }),
    "No targets selected"
  );
  assert.equal(
    YTGS.formatStatus({ enabled: true, thumbnails: true, videos: false, shorts: true, intensity: 100 }),
    "Thumbnails, Shorts · 100%"
  );
  assert.equal(
    YTGS.formatStatus({ enabled: true, thumbnails: true, videos: true, shorts: true, intensity: 0 }),
    "Thumbnails, Videos, Shorts · 0%"
  );
  assert.equal(
    YTGS.formatStatus({ enabled: true, thumbnails: false, videos: true, shorts: false, intensity: 55 }),
    "Videos · 55%"
  );
});

test("mergeStorageChanges updates changed keys and resets removed keys", () => {
  const current = {
    enabled: true,
    thumbnails: false,
    hoverReveal: true,
    videos: true,
    shorts: false,
    intensity: 60
  };
  const next = YTGS.mergeStorageChanges(current, {
    videos: { newValue: false },
    thumbnails: { oldValue: false, newValue: undefined },
    intensity: { newValue: 85 }
  });
  assert.deepEqual(next, {
    enabled: true,
    thumbnails: true, // reset to default
    hoverReveal: true,
    videos: false,
    shorts: false,
    intensity: 85
  });
});

test("manifest.json is valid MV3 and all referenced files & PNG icons exist", () => {
  const manifestPath = path.join(ROOT, "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.name);
  assert.ok(manifest.version);
  assert.deepEqual(manifest.permissions, ["storage"]);
  assert.ok(fs.existsSync(path.join(ROOT, manifest.action.default_popup)));

  for (const [size, relPath] of Object.entries(manifest.icons)) {
    const iconPath = path.join(ROOT, relPath);
    assert.ok(fs.existsSync(iconPath), `Missing icon: ${relPath}`);
    const dims = readPngDimensions(iconPath);
    assert.equal(dims.width, Number(size), `Width mismatch for ${relPath}`);
    assert.equal(dims.height, Number(size), `Height mismatch for ${relPath}`);
  }

  for (const [size, relPath] of Object.entries(manifest.action.default_icon)) {
    const iconPath = path.join(ROOT, relPath);
    assert.ok(fs.existsSync(iconPath), `Missing action icon: ${relPath}`);
    const dims = readPngDimensions(iconPath);
    assert.equal(dims.width, Number(size));
    assert.equal(dims.height, Number(size));
  }

  assert.ok(Array.isArray(manifest.content_scripts) && manifest.content_scripts.length === 1);
  const cs = manifest.content_scripts[0];
  assert.equal(cs.run_at, "document_start");
  assert.deepEqual(cs.matches, ["*://*.youtube.com/*"]);
  for (const rel of [...cs.css, ...cs.js]) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing content script asset: ${rel}`);
  }
});

test("popup.html obeys MV3 CSP (no inline scripts or inline event handlers)", () => {
  const html = fs.readFileSync(path.join(ROOT, "popup/popup.html"), "utf8");
  const scriptTags = html.match(/<script\b[^>]*>/gi) || [];
  assert.ok(scriptTags.length > 0, "Expected external script tags in popup.html");
  for (const tag of scriptTags) {
    assert.match(tag, /\bsrc=/i, `Inline <script> not allowed in MV3 popup: ${tag}`);
  }
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, "Inline event handler attribute found in popup.html");
});

test("content.css scopes rules with :where() to preserve state-attribute override precedence", () => {
  const css = fs.readFileSync(path.join(ROOT, "src/content.css"), "utf8");
  const whereCount = (css.match(/:where\(/g) || []).length;
  assert.ok(whereCount >= 8, `Expected :where() target wrappers, found ${whereCount}`);
  assert.match(css, /\[data-ytgs-thumbnails="true"\]\[data-ytgs-shorts="false"\]/);
  assert.match(css, /\[data-ytgs-hover-reveal="true"\]\[data-ytgs-thumbnails="true"\]/);
  assert.match(css, /\[data-ytgs-hover-reveal="true"\]\[data-ytgs-shorts="true"\]/);
  assert.match(css, /grayscale\(var\(--ytgs-intensity, 100%\)\)/);
  assert.doesNotMatch(css, /\n\s*:is\(\s*ytd-thumbnail/m, "Top-level target group should use :where(), not :is()");
});
