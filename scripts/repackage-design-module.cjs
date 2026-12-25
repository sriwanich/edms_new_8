const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const AdmZip = require('adm-zip');

const ROOT_DIR = path.resolve(__dirname, '..');
const DESIGN_MOD_DIR = path.join(ROOT_DIR, 'modules', 'design');
const MODULE_PACKAGES_DIR = path.join(ROOT_DIR, 'module-packages');
const EDMS_MODULES_JSON = path.join(ROOT_DIR, 'data', 'edms_modules.json');

const OUT_MOD_ZIP = path.join(MODULE_PACKAGES_DIR, 'edms-module-design.zip');

function formatDateTime(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function shouldExclude(relPath) {
  const norm = relPath.replace(/\\/g, '/');
  if (!norm) return false;
  if (norm === 'database/data.json') return true;
  if (norm === 'database/google_fonts_cache.json' || norm.includes('.tmp')) return true;
  if (norm === 'uploads' || norm.startsWith('uploads/')) return true;
  if (norm === 'node_modules' || norm.startsWith('node_modules/')) return true;
  const parts = norm.split('/');
  if (parts.some((p) => p === '.DS_Store' || p === 'Thumbs.db' || p.startsWith('.'))) {
    return true;
  }
  return false;
}

function collectFiles(dir, baseDir = dir, list = []) {
  if (!fs.existsSync(dir)) return list;
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const abs = path.join(dir, entry.name);
    const rel = path.relative(baseDir, abs).replace(/\\/g, '/');
    if (shouldExclude(rel)) continue;
    if (entry.isDirectory()) {
      collectFiles(abs, baseDir, list);
    } else if (entry.isFile()) {
      list.push({ abs, rel });
    }
  }
  return list;
}

function main() {
  if (!fs.existsSync(DESIGN_MOD_DIR)) {
    throw new Error(`Module directory not found: ${DESIGN_MOD_DIR}`);
  }
  const manifestPath = path.join(DESIGN_MOD_DIR, 'module.manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`module.manifest.json not found in ${DESIGN_MOD_DIR}`);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const version = String(manifest.version || '2.0.0');
  const rootZipName = `Graphic-Studio-Pro-v${version}.zip`;
  const outRootZip = path.join(ROOT_DIR, rootZipName);

  const files = collectFiles(DESIGN_MOD_DIR);
  const zip = new AdmZip();
  for (const file of files) {
    zip.addFile(file.rel, fs.readFileSync(file.abs));
  }

  const buffer = zip.toBuffer();
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

  fs.mkdirSync(MODULE_PACKAGES_DIR, { recursive: true });
  fs.writeFileSync(OUT_MOD_ZIP, buffer);
  fs.writeFileSync(outRootZip, buffer);

  if (fs.existsSync(EDMS_MODULES_JSON)) {
    const registry = JSON.parse(fs.readFileSync(EDMS_MODULES_JSON, 'utf8'));
    const nowStr = formatDateTime();
    registry.updatedAt = nowStr;
    if (Array.isArray(registry.modules)) {
      const idx = registry.modules.findIndex((m) => m.id === 'design');
      if (idx !== -1) {
        const existing = registry.modules[idx];
        registry.modules[idx] = {
          ...existing,
          name: manifest.name || existing.name,
          shortName: manifest.shortName || existing.shortName,
          version,
          description: manifest.description || existing.description,
          entryUrl: manifest.entryUrl || existing.entryUrl,
          mobileEntryUrl: manifest.mobileEntryUrl || existing.mobileEntryUrl,
          apiPrefix: manifest.apiPrefix || existing.apiPrefix,
          quickLinks: Array.isArray(manifest.quickLinks) ? manifest.quickLinks : existing.quickLinks,
          permissions: Array.isArray(manifest.permissions) ? manifest.permissions : existing.permissions,
          packageSha256: sha256,
          updatedAt: nowStr,
          runtimeStatus: 'active',
          runtimeError: null,
        };
      }
    }
    fs.writeFileSync(EDMS_MODULES_JSON, JSON.stringify(registry, null, 2) + '\n', 'utf8');
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        version,
        fileCount: files.length,
        bytes: buffer.length,
        sha256,
        outputs: [OUT_MOD_ZIP, outRootZip],
      },
      null,
      2
    )
  );
}

main();
