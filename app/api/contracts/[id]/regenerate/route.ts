import { NextRequest, NextResponse } from "next/server"
import { ObjectId } from "mongodb"
import { withAuth } from "@/lib/api-auth"
import { badRequest } from "@/lib/api-helpers"
import { getAppSettings } from "@/lib/app-settings"
import { findMissingContractData, uploadContractPdf } from "@/lib/generate-contract"
import { parseObjectIdParam } from "@/lib/mongo-helpers"
import { getCollection } from "@/lib/mongodb"
import { findRoomWithHouse } from "@/lib/rooms"
import { serializeContract } from "@/lib/serializers/contract"
import { serializeTenant } from "@/lib/serializers/tenant"

/** Rebuilds the PDF of a generated contract that nobody has signed, with the current room, tenant and contract data. */
export const POST = withAuth(
  async (_req: NextRequest, _user, { params }: { params: Promise<{ id: string }> }) => {
    const idParsed = parseObjectIdParam((await params).id)
    if ("error" in idParsed) return idParsed.error

    const contractsCol = await getCollection("contracts")
    const contract = await contractsCol.findOne({ _id: idParsed.value })
    if (!contract) {
      return NextResponse.json({ error: "Contract not found" }, { status: 404 })
    }
    if (!contract.generatedAt || contract.status !== "ready_to_sign") {
      return badRequest("Only generated contracts that are ready to sign can be regenerated")
    }

    const place = await findRoomWithHouse(contract.roomId)
    const tenantDoc = await (
      await getCollection("tenants")
    ).findOne({ _id: new ObjectId(String(contract.tenantId)), isDeleted: { $ne: true } })
    if (!place || !tenantDoc) return badRequest("The room or the tenant of this contract no longer exists")

    const data = {
      settings: await getAppSettings(),
      ...place,
      tenant: serializeTenant(tenantDoc),
      terms: {
        startDate: contract.startDate,
        endDate: contract.endDate,
        monthlyPrice: contract.monthlyPrice,
        durationLabel: contract.durationLabel,
        signingDate: contract.signingDate,
      },
    }
    if (findMissingContractData(data).length > 0) {
      return badRequest("Some contract data is missing", { code: "contract_data_missing" })
    }

    const pdfUrl = await uploadContractPdf(contract._id.toString(), data)
    const updated = await contractsCol.findOneAndUpdate(
      { _id: contract._id },
      { $set: { pdfUrl, generatedAt: new Date(), updatedAt: new Date() } },
      { returnDocument: "after" }
    )
    return NextResponse.json(serializeContract(updated))
  },
  { adminOnly: true }
)
