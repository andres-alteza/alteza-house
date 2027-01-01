import { NextRequest, NextResponse } from "next/server"
import { ObjectId } from "mongodb"
import { withAuth } from "@/lib/api-auth"
import { badRequest } from "@/lib/api-helpers"
import { getAppSettings } from "@/lib/app-settings"
import { addDays } from "@/lib/contract-helpers"
import { findContractOverlap } from "@/lib/contract-overlap"
import type { ContractPdfData } from "@/lib/contract-template"
import { findMissingContractData, uploadContractPdf } from "@/lib/generate-contract"
import { getCollection } from "@/lib/mongodb"
import { getBogotaDateParts } from "@/lib/payment-periods"
import { findRoomWithHouse, roomSnapshot } from "@/lib/rooms"
import { generateContractsSchema } from "@/lib/schemas/contract"
import { serializeContract } from "@/lib/serializers/contract"
import { serializeTenant } from "@/lib/serializers/tenant"
import type { GenerateContractError } from "@/lib/types"

const OVERLAP_CODES = { tenant: "tenantOverlap", room: "roomOverlap" }

type PreparedContract = {
  _id: ObjectId
  data: ContractPdfData
  guardian: { guardianIdIssuePlace?: string; guardianCity?: string; guardianEmail?: string }
  /** The room's approved contract that must end the day before this one starts. */
  endingContractId?: ObjectId
}

/** All or nothing: every contract is checked and its PDF stored before anything is saved. */
export const POST = withAuth(
  async (req: NextRequest) => {
    const parsed = generateContractsSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      const errors = parsed.error.issues
        .filter((issue) => issue.path.length === 3)
        .map((issue) => ({
          index: issue.path[1],
          field: issue.path[2],
          code: issue.code === "too_small" || issue.code === "invalid_type" ? "required" : "invalid",
        }))
      return badRequest("Some contract fields are missing or invalid", { errors })
    }

    const rows = parsed.data.contracts
    const settings = await getAppSettings()
    const tenantsCol = await getCollection("tenants")
    const contractsCol = await getCollection("contracts")
    const errors: GenerateContractError[] = []
    const prepared: PreparedContract[] = []

    for (const [index, row] of rows.entries()) {
      const { roomId, tenantId, startDate, endDate } = row
      const place = await findRoomWithHouse(roomId)
      const tenantDoc = ObjectId.isValid(tenantId)
        ? await tenantsCol.findOne({ _id: new ObjectId(tenantId), isDeleted: { $ne: true } })
        : null
      if (!place) errors.push({ index, field: "roomId", code: "notFound" })
      if (!tenantDoc) errors.push({ index, field: "tenantId", code: "notFound" })
      if (!place || !tenantDoc) continue

      const savedTenant = serializeTenant(tenantDoc)
      const guardian = {
        guardianIdIssuePlace: row.guardianIdIssuePlace || savedTenant.guardianIdIssuePlace,
        guardianCity: row.guardianCity || savedTenant.guardianCity,
        guardianEmail: row.guardianEmail ?? savedTenant.guardianEmail,
      }
      const data: ContractPdfData = { settings, ...place, tenant: { ...savedTenant, ...guardian }, terms: row }
      errors.push(...findMissingContractData(data).map((error) => ({ index, ...error })))

      if (endDate <= startDate) {
        errors.push({ index, field: "endDate", code: "endBeforeStart" })
        continue
      }

      const ending = row.endCurrentContract
        ? await contractsCol.findOne({
            roomId,
            status: "approved",
            startDate: { $lt: startDate },
            endDate: { $gte: startDate },
          })
        : null
      const earlier = rows.slice(0, index).filter((other) => other.startDate <= endDate && other.endDate >= startDate)
      const overlap = earlier.some((other) => other.tenantId === tenantId)
        ? "tenant"
        : earlier.some((other) => other.roomId === roomId)
          ? "room"
          : await findContractOverlap({ tenantId, roomId, startDate, endDate, excludeId: ending?._id })
      if (overlap) errors.push({ index, field: "startDate", code: OVERLAP_CODES[overlap] })

      prepared.push({ _id: new ObjectId(), data, guardian, endingContractId: ending?._id })
    }

    if (errors.length > 0) {
      const status = errors.some((error) => error.code.endsWith("Overlap")) ? 409 : 400
      return NextResponse.json({ error: "Some contracts cannot be generated", errors }, { status })
    }

    const now = new Date()
    const contracts = await Promise.all(
      prepared.map(async ({ _id, data }) => ({
        _id,
        tenantId: data.tenant.id,
        tenantName: data.tenant.name,
        ...roomSnapshot(data),
        startDate: data.terms.startDate,
        endDate: data.terms.endDate,
        monthlyPrice: data.terms.monthlyPrice,
        signingDate: data.terms.signingDate,
        status: "ready_to_sign",
        pdfUrl: await uploadContractPdf(_id.toString(), data),
        signedPdfUrl: "",
        generatedAt: now,
        createdAt: now,
      }))
    )

    // The new contracts go first: if they cannot be saved, the tenants and the contracts they replace stay as they were.
    await contractsCol.insertMany(contracts)

    for (const { data, guardian, endingContractId } of prepared) {
      await tenantsCol.updateOne({ _id: new ObjectId(data.tenant.id) }, { $set: { ...guardian, updatedAt: now } })
      if (endingContractId) {
        // A contract that still has days left stays approved, so its last months keep being charged.
        const endDate = addDays(data.terms.startDate, -1)
        const finished = endDate < getBogotaDateParts(now).date
        await contractsCol.updateOne(
          { _id: endingContractId },
          { $set: { endDate, ...(finished ? { status: "finished" } : {}), updatedAt: now } }
        )
      }
    }
    return NextResponse.json(contracts.map(serializeContract), { status: 201 })
  },
  { adminOnly: true }
)
