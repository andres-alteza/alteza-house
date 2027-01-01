import { NextRequest, NextResponse } from "next/server"
import { getCollection } from "@/lib/mongodb"
import { withAuth } from "@/lib/api-auth"
import { parseObjectIdParam } from "@/lib/mongo-helpers"
import { parseJson } from "@/lib/api-helpers"
import { updateContractSchema } from "@/lib/schemas/contract"
import { findContractOverlap, overlapResponse } from "@/lib/contract-overlap"
import { serializeContract } from "@/lib/serializers/contract"
import { contractPdfHttpError } from "@/lib/assert-contract-pdfs"
import { verifyContractPdfsBeforeSave } from "@/lib/save-contract-pdfs"

export const PUT = withAuth(
  async (req: NextRequest, _user, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params
  const idParsed = parseObjectIdParam(id)
  if ("error" in idParsed) return idParsed.error

  const parsed = await parseJson(req, updateContractSchema)
  if ("error" in parsed) return parsed.error

  const col = await getCollection("contracts")
  const existing = await col.findOne({ _id: idParsed.value })
  if (!existing) {
    return NextResponse.json({ error: "Contract not found" }, { status: 404 })
  }

  const overlap = await findContractOverlap({
    tenantId: parsed.data.tenantId ?? existing.tenantId,
    roomId: existing.roomId,
    startDate: parsed.data.startDate ?? existing.startDate,
    endDate: parsed.data.endDate ?? existing.endDate,
    excludeId: idParsed.value,
  })
  if (overlap) return overlapResponse(overlap)

  const updateFields: Record<string, unknown> = { ...parsed.data, updatedAt: new Date() }
  const contractId = existing._id.toString()
  const existingTenantId = String(existing.tenantId)

  try {
    const verifiedPdfs = await verifyContractPdfsBeforeSave({
      existingTenantId,
      requestedTenantId: parsed.data.tenantId,
      contractId,
      pdfUrl: parsed.data.pdfUrl,
      signedPdfUrl: parsed.data.signedPdfUrl,
    })
    if (verifiedPdfs.pdfUrl) updateFields.pdfUrl = verifiedPdfs.pdfUrl
    if (verifiedPdfs.signedPdfUrl) updateFields.signedPdfUrl = verifiedPdfs.signedPdfUrl
  } catch (error) {
    const mapped = contractPdfHttpError(error)
    if (mapped) return NextResponse.json(mapped, { status: 400 })
    throw error
  }

  const updated = await col.findOneAndUpdate(
    { _id: idParsed.value },
    { $set: updateFields },
    { returnDocument: "after" }
  )
  if (!updated) {
    return NextResponse.json({ error: "Contract not found" }, { status: 404 })
  }

  return NextResponse.json(serializeContract(updated))
  },
  { adminOnly: true }
)

export const DELETE = withAuth(
  async (req: NextRequest, _user, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params
  const idParsed = parseObjectIdParam(id)
  if ("error" in idParsed) return idParsed.error

  const col = await getCollection("contracts")
  const existing = await col.findOne({ _id: idParsed.value })
  if (!existing) {
    return NextResponse.json({ error: "Contract not found" }, { status: 404 })
  }
  if (existing.status === "approved" || existing.status === "finished") {
    return NextResponse.json({ error: "Approved or finished contracts cannot be deleted" }, { status: 400 })
  }
  await col.deleteOne({ _id: idParsed.value })

  return NextResponse.json({ success: true })
  },
  { adminOnly: true }
)
