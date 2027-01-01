import { NextRequest, NextResponse } from "next/server"
import { getCollection } from "@/lib/mongodb"
import { withAuth } from "@/lib/api-auth"
import { parseObjectIdParam } from "@/lib/mongo-helpers"
import { parseJson } from "@/lib/api-helpers"
import { houseSchema } from "@/lib/schemas/house"
import { serializeHouse } from "@/lib/serializers/house"

export const PUT = withAuth(
  async (req: NextRequest, _user, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params
  const idParsed = parseObjectIdParam(id)
  if ("error" in idParsed) return idParsed.error

  const bodyParsed = await parseJson(req, houseSchema)
  if ("error" in bodyParsed) return bodyParsed.error

  const col = await getCollection("houses")
  const updated = await col.findOneAndUpdate(
    { _id: idParsed.value },
    { $set: { ...bodyParsed.data, updatedAt: new Date() } },
    { returnDocument: "after" }
  )
  if (!updated) {
    return NextResponse.json({ error: "House not found" }, { status: 404 })
  }

  return NextResponse.json(serializeHouse(updated))
  },
  { adminOnly: true }
)

export const DELETE = withAuth(
  async (req: NextRequest, _user, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params
  const idParsed = parseObjectIdParam(id)
  if ("error" in idParsed) return idParsed.error

  const col = await getCollection("houses")
  await col.deleteOne({ _id: idParsed.value })

  return NextResponse.json({ success: true })
  },
  { adminOnly: true }
)
