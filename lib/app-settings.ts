import type { Settings } from "@/lib/types"
import { getCollection } from "@/lib/mongodb"
import { BOOTSTRAP_ADMIN_EMAILS, DEFAULT_SETTINGS } from "@/lib/default-settings"

export const SETTINGS_ID = "app-settings"

const SETTINGS_CACHE_TTL_MS = 30_000

type AppSettingsCache = {
  value: Settings | null
  expiresAt: number
  promise: Promise<Settings> | null
}

declare global {
  var __appSettingsCache: AppSettingsCache | undefined
}

const appSettingsCache: AppSettingsCache =
  globalThis.__appSettingsCache ??
  ({
    value: null,
    expiresAt: 0,
    promise: null,
  } satisfies AppSettingsCache)

globalThis.__appSettingsCache = appSettingsCache

function normalizeEmails(emails: string[]) {
  const normalized = emails.map((e) => e.trim().toLowerCase()).filter(Boolean)
  return Array.from(new Set(normalized))
}

export type SettingsDoc = Partial<Settings> & {
  _id: string
  notificationEmail?: string
  createdAt?: Date
  updatedAt?: Date
}

/** Stored settings with defaults for anything an older document does not have yet. */
export function settingsFromDoc(doc: SettingsDoc | null): Settings {
  const stored = Object.fromEntries(
    Object.keys(DEFAULT_SETTINGS).map((key) => {
      const name = key as keyof Settings
      return [name, doc?.[name] ?? DEFAULT_SETTINGS[name]]
    })
  ) as unknown as Settings
  if (!Array.isArray(doc?.notificationEmails) && doc?.notificationEmail) {
    stored.notificationEmails = [doc.notificationEmail]
  }
  return stored
}

export async function getAppSettings(): Promise<Settings> {
  if (appSettingsCache.value && appSettingsCache.expiresAt > Date.now()) {
    return appSettingsCache.value
  }
  if (appSettingsCache.promise) {
    return appSettingsCache.promise
  }

  appSettingsCache.promise = loadAppSettings()
  try {
    const settings = await appSettingsCache.promise
    appSettingsCache.value = settings
    appSettingsCache.expiresAt = Date.now() + SETTINGS_CACHE_TTL_MS
    return settings
  } finally {
    appSettingsCache.promise = null
  }
}

async function loadAppSettings(): Promise<Settings> {
  const settingsCol = await getCollection<SettingsDoc>("settings")
  const settings = await settingsCol.findOne({ _id: SETTINGS_ID })

  const stored = settingsFromDoc(settings)

  return {
    ...stored,
    adminEmails: normalizeEmails([...stored.adminEmails, ...BOOTSTRAP_ADMIN_EMAILS]),
    notificationEmails: normalizeEmails(stored.notificationEmails),
  }
}

export async function getAdminEmails(): Promise<string[]> {
  const settings = await getAppSettings()
  return settings.adminEmails
}

export function invalidateAppSettingsCache() {
  appSettingsCache.value = null
  appSettingsCache.expiresAt = 0
  appSettingsCache.promise = null
}

