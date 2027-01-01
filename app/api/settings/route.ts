import { NextRequest, NextResponse } from "next/server"
import { randomBytes } from "crypto"
import { getCollection } from "@/lib/mongodb"
import { withAuth } from "@/lib/api-auth"
import { SETTINGS_ID, invalidateAppSettingsCache, settingsFromDoc, type SettingsDoc } from "@/lib/app-settings"
import { DEFAULT_SETTINGS } from "@/lib/default-settings"
import { parseJson } from "@/lib/api-helpers"
import { settingsSchema } from "@/lib/schemas/settings"
import {
  createUserWithEmailPassword,
  deleteUserByUid,
  generatePasswordResetLink,
  getUserByEmail,
} from "@/lib/fb-admin"
import { sendPasswordResetEmail } from "@/lib/resend"

function resolveAppOrigin(req: NextRequest) {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.APP_URL?.trim()
  if (envUrl) return envUrl.replace(/\/$/, "")
  return new URL(req.url).origin
}

function normalizeEmails(emails: string[]) {
  const normalized = emails.map((email) => email.trim().toLowerCase()).filter(Boolean)
  return Array.from(new Set(normalized))
}

function getFindOneValue<T>(result: any): T | null {
  if (!result) return null
  if (typeof result === "object" && "value" in result) return result.value as T | null
  return result as T
}

function getFindOneAndUpdateValue<T>(result: any): T | null {
  if (!result) return null
  if (typeof result === "object" && "value" in result) return result.value as T | null
  return result as T
}

export const GET = withAuth(
  async (_req: NextRequest) => {
  const col = await getCollection<SettingsDoc>("settings")
  const result = await col.findOneAndUpdate(
    { _id: SETTINGS_ID },
    {
      $setOnInsert: {
        ...DEFAULT_SETTINGS,
        notificationEmail: DEFAULT_SETTINGS.notificationEmails[0] ?? "",
      },
    },
    { upsert: true, returnDocument: "after" }
  )
  const settings = getFindOneAndUpdateValue<SettingsDoc>(result)

  return NextResponse.json(settingsFromDoc(settings))
  },
  { adminOnly: true }
)

export const PUT = withAuth(
  async (req: NextRequest) => {
  const parsed = await parseJson(req, settingsSchema)
  if ("error" in parsed) return parsed.error
  const settings = {
    ...parsed.data,
    adminEmails: normalizeEmails(parsed.data.adminEmails),
    notificationEmails: normalizeEmails(parsed.data.notificationEmails),
  }

  const col = await getCollection<SettingsDoc>("settings")
  const existingSettings = getFindOneValue<SettingsDoc>(await col.findOne({ _id: SETTINGS_ID }))
  const existingAdminEmails = normalizeEmails(existingSettings?.adminEmails ?? DEFAULT_SETTINGS.adminEmails)
  const addedAdminEmails = settings.adminEmails.filter((email) => !existingAdminEmails.includes(email))
  const createdFirebaseUserUids: string[] = []

  const generateBootstrapPassword = () => {
    const raw = randomBytes(12).toString("base64url")
    return `Bootstrap!${raw}`
  }

  try {
    const continueUrl = `${resolveAppOrigin(req)}/`
    for (const adminEmail of addedAdminEmails) {
      const existingFirebaseUser = await getUserByEmail(adminEmail)
      if (!existingFirebaseUser) {
        const firebaseUser = await createUserWithEmailPassword({
          email: adminEmail,
          password: generateBootstrapPassword(),
          displayName: adminEmail,
        })
        createdFirebaseUserUids.push(firebaseUser.uid)
      }

      const resetLink = await generatePasswordResetLink(adminEmail, continueUrl)
      await sendPasswordResetEmail({ to: adminEmail, link: resetLink })
    }

    await col.updateOne(
      { _id: SETTINGS_ID },
      {
        $set: {
          ...settings,
          // Keep legacy field for DB validator/backward compatibility.
          notificationEmail: settings.notificationEmails[0] ?? "",
          updatedAt: new Date(),
        },
        $setOnInsert: {
          createdAt: new Date(),
        },
      },
      { upsert: true }
    )
    invalidateAppSettingsCache()
  } catch (error) {
    for (const uid of createdFirebaseUserUids) {
      try {
        await deleteUserByUid(uid)
      } catch {
        // Preserve original error and avoid masking with cleanup failures.
      }
    }
    throw error
  }

  return NextResponse.json(settings)
  },
  { adminOnly: true }
)
