import { NextRequest, NextResponse } from "next/server"
import { getCollection } from "@/lib/mongodb"
import { withAuth } from "@/lib/api-auth"
import { parseJson } from "@/lib/api-helpers"
import { createContractSchema } from "@/lib/schemas/contract"
import { findContractOverlap, overlapResponse } from "@/lib/contract-overlap"
import { findRoomWithHouse, roomSnapshot } from "@/lib/rooms"
import { serializeContract } from "@/lib/serializers/contract"

export const GET = withAuth(async (req: NextRequest, user) => {
  const col = await getCollection("contracts")
  let query = {}

  // Tenants can only see their own contracts
  if (user.role === "tenant") {
    const tenantsCol = await getCollection("tenants")
    const tenant = await tenantsCol.findOne({ email: user.email })
    if (tenant) {
      query = { tenantId: tenant._id.toString() }
    } else {
      return NextResponse.json([])
    }
  }

  const contracts = await col.find(query).sort({ startDate: -1 }).toArray()

  return NextResponse.json(contracts.map(serializeContract))
})

export const POST = withAuth(
  async (req: NextRequest) => {
  const parsed = await parseJson(req, createContractSchema)
  if ("error" in parsed) return parsed.error
  const { roomId, ...contract } = parsed.data

  const room = roomId ? await findRoomWithHouse(roomId) : null
  if (roomId && !room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 })
  }

  const overlap = await findContractOverlap({ ...contract, roomId })
  if (overlap) return overlapResponse(overlap)

  const col = await getCollection("contracts")
  const contractToInsert = {
    ...contract,
    ...(room ? roomSnapshot(room) : {}),
    status: "ready_to_sign",
    pdfUrl: "",
    signedPdfUrl: "",
    createdAt: new Date(),
  }
  const result = await col.insertOne(contractToInsert)

  return NextResponse.json(serializeContract({ _id: result.insertedId, ...contractToInsert }), {
    status: 201,
  })
  },
  { adminOnly: true }
)
