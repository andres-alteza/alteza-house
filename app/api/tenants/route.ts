import { NextRequest, NextResponse } from "next/server"
import { randomBytes } from "crypto"
import { getCollection } from "@/lib/mongodb"
import { withAuth } from "@/lib/api-auth"
import { parseJson } from "@/lib/api-helpers"
import { createTenantSchema } from "@/lib/schemas/tenant"
import { serializeTenant } from "@/lib/serializers/tenant"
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

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

export const GET = withAuth(async (req: NextRequest, user) => {
  const col = await getCollection("tenants")
  let query: Record<string, any> = { isDeleted: { $ne: true } }

  // Tenants can only see themselves
  if (user.role === "tenant") {
    query = { email: user.email, isDeleted: { $ne: true } }
  }

  const tenants = await col.find(query).sort({ name: 1 }).toArray()

  return NextResponse.json(tenants.map(serializeTenant))
})

export const POST = withAuth(
  async (req: NextRequest) => {
  const parsed = await parseJson(req, createTenantSchema)
  if ("error" in parsed) return parsed.error
  const tenant = {
    ...parsed.data,
    email: parsed.data.email.toLowerCase(),
    tenantTypeId: parsed.data.tenantTypeId.toLowerCase(),
  }

  const generateBootstrapPassword = () => {
    const raw = randomBytes(12).toString("base64url")
    return `Bootstrap!${raw}`
  }

  const col = await getCollection("tenants")
  const existingActiveTenantByIdentity = await col.findOne({
    tenantTypeId: new RegExp(`^${escapeRegex(tenant.tenantTypeId)}$`, "i"),
    tenantIdNumber: new RegExp(`^${escapeRegex(tenant.tenantIdNumber)}$`, "i"),
    isDeleted: { $ne: true },
  })
  if (existingActiveTenantByIdentity) {
    return NextResponse.json(
      { error: "There is already a tenant with this ID type and ID number.", code: "duplicate_id" },
      { status: 409 }
    )
  }

  const existingDeletedTenantByIdentity = await col.findOne({
    tenantTypeId: new RegExp(`^${escapeRegex(tenant.tenantTypeId)}$`, "i"),
    tenantIdNumber: new RegExp(`^${escapeRegex(tenant.tenantIdNumber)}$`, "i"),
    isDeleted: true,
  })

  const existingActiveTenantByEmail = await col.findOne({
    email: new RegExp(`^${escapeRegex(tenant.email)}$`, "i"),
    isDeleted: { $ne: true },
  })
  if (existingActiveTenantByEmail) {
    return NextResponse.json(
      { error: "There is already a tenant with this email.", code: "duplicate_email" },
      { status: 409 }
    )
  }

  const existingFirebaseUser = await getUserByEmail(tenant.email)
  let firebaseUid = existingFirebaseUser?.uid
  let createdFirebaseUser = false
  let passwordResetEmailSent = false

  if (!firebaseUid) {
    const bootstrapPassword = generateBootstrapPassword()
    const firebaseUser = await createUserWithEmailPassword({
      email: tenant.email,
      password: bootstrapPassword,
      displayName: tenant.name,
    })
    firebaseUid = firebaseUser.uid
    createdFirebaseUser = true

    try {
      const continueUrl = `${resolveAppOrigin(req)}/`
      const resetLink = await generatePasswordResetLink(tenant.email, continueUrl)
      await sendPasswordResetEmail({ to: tenant.email, link: resetLink })
      passwordResetEmailSent = true
    } catch (error) {
      await deleteUserByUid(firebaseUid)
      throw error
    }
  }

  try {
    if (existingDeletedTenantByIdentity) {
      await col.updateOne(
        { _id: existingDeletedTenantByIdentity._id },
        {
          $set: {
            ...tenant,
            firebaseUid,
            isDeleted: false,
            updatedAt: new Date(),
          },
          $unset: { deletedAt: "" },
        }
      )

      return NextResponse.json(
        {
          id: existingDeletedTenantByIdentity._id.toString(),
          ...tenant,
          auth: {
            firebaseUserCreated: createdFirebaseUser,
            passwordResetEmailSent,
          },
        },
        { status: 200 }
      )
    }

    const result = await col.insertOne({
      ...tenant,
      firebaseUid,
      isDeleted: false,
      createdAt: new Date(),
    })

    return NextResponse.json(
      {
        id: result.insertedId.toString(),
        ...tenant,
        auth: {
          firebaseUserCreated: createdFirebaseUser,
          passwordResetEmailSent,
        },
      },
      { status: 201 }
    )
  } catch (error) {
    if (createdFirebaseUser && firebaseUid) {
      try {
        await deleteUserByUid(firebaseUid)
      } catch {
        // Keep original insert error response while avoiding duplicate Firebase users.
      }
    }
    throw error
  }
  },
  { adminOnly: true }
)
