// Backs up and restores everything the app keeps in localStorage.
// Values are copied as the raw strings written by useStorage(), so new fields need no changes here.

const BACKUP_APP = "drunagor-helper";
const BACKUP_VERSION = 1;

// Other sites on the same origin (e.g. *.github.io project pages) share our localStorage,
// so only touch keys that belong to our stores. Add the prefix here when adding a new store.
const KEY_PREFIXES = [
  "CampaignStore.",
  "ContentStore.",
  "HeroStore.",
  "LanguageStore.",
  "PartyStore.",
  "VariantStore.",
  "initiative.",
];

const ARRAY_KEYS = ["CampaignStore.campaigns", "HeroStore.heroes"];

export interface Backup {
  app: string;
  version: number;
  createdAt: string;
  data: Record<string, string>;
}

function isAppKey(key: string): boolean {
  return KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

function readAppData(): Record<string, string> {
  const data: Record<string, string> = {};
  Object.keys(localStorage)
    .filter(isAppKey)
    .forEach((key) => {
      data[key] = localStorage.getItem(key) ?? "";
    });
  return data;
}

function replaceAppData(data: Record<string, string>) {
  Object.keys(localStorage)
    .filter(isAppKey)
    .forEach((key) => localStorage.removeItem(key));
  Object.keys(data).forEach((key) => localStorage.setItem(key, data[key]));
}

export function createBackup(): Backup {
  return { app: BACKUP_APP, version: BACKUP_VERSION, createdAt: new Date().toISOString(), data: readAppData() };
}

export function downloadBackup(backup: Backup) {
  // 2026-12-30T14:05:09.000Z -> 2026-12-30-140509 (UTC)
  const stamp = backup.createdAt.slice(0, 19).replace("T", "-").replace(/:/g, "");
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `drunagor-helper-backup-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Some browsers start reading the blob only after the click has been handled.
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Throws when the content is not a backup this version of the app can restore. */
export function parseBackup(content: string): Backup {
  const backup = JSON.parse(content);
  if (backup?.app !== BACKUP_APP || backup.version !== BACKUP_VERSION) {
    throw new Error("Not a supported backup");
  }
  if (isNaN(Date.parse(backup.createdAt))) {
    throw new Error("Backup has no valid date");
  }
  if (typeof backup.data !== "object" || backup.data === null) {
    throw new Error("Backup has no data");
  }

  const data: Record<string, string> = {};
  Object.keys(backup.data)
    .filter(isAppKey)
    .forEach((key) => {
      const value = backup.data[key];
      if (typeof value !== "string" || (ARRAY_KEYS.includes(key) && !Array.isArray(JSON.parse(value)))) {
        throw new Error(`Invalid value for ${key}`);
      }
      data[key] = value;
    });
  if (Object.keys(data).length === 0) {
    throw new Error("Backup is empty");
  }

  return { app: backup.app, version: backup.version, createdAt: backup.createdAt, data };
}

/**
 * Replaces all app data. The stores still hold the old state afterwards, so the page must be
 * reloaded straight away.
 */
export function restoreBackup(backup: Backup) {
  const previous = readAppData();
  try {
    replaceAppData(backup.data);
  } catch (e) {
    // e.g. storage quota exceeded: don't leave a half restored state behind
    replaceAppData(previous);
    throw e;
  }
}
