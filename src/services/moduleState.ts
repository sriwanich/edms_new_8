import fs from 'fs';
import path from 'path';

const MODULE_REGISTRY_FILE = path.resolve(process.cwd(), 'data', 'edms_modules.json');
const runtimeInstalledOverrides = new Map<string, boolean>();
let hasRuntimeRegistryLoaded = false;

export function setModuleInstalledState(moduleId: string, installed: boolean): void {
  const id = String(moduleId || '').trim().toLowerCase();
  if (!id) return;
  hasRuntimeRegistryLoaded = true;
  runtimeInstalledOverrides.set(id, Boolean(installed));
}

export function clearModuleInstalledState(moduleId: string): void {
  const id = String(moduleId || '').trim().toLowerCase();
  if (!id) return;
  hasRuntimeRegistryLoaded = true;
  runtimeInstalledOverrides.set(id, false);
}

export function isModuleInstalledSync(moduleId: string): boolean {
  const id = String(moduleId || '').trim().toLowerCase();
  if (!id) return false;

  if (runtimeInstalledOverrides.has(id)) {
    return Boolean(runtimeInstalledOverrides.get(id));
  }
  if (hasRuntimeRegistryLoaded) {
    return false;
  }

  try {
    if (fs.existsSync(MODULE_REGISTRY_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(MODULE_REGISTRY_FILE, 'utf8'));
      const list = Array.isArray(parsed?.modules) ? parsed.modules : [];
      const found = list.find((m: any) => String(m?.id || '').trim().toLowerCase() === id);
      if (found) {
        return Boolean(found.installed);
      }
      return false;
    }
  } catch {
    // Fallback to safe default below
  }

  // Default state on a clean EDMS Core installation: pure EDMS Core with no extra modules installed.
  return false;
}
