import { NextRequest, NextResponse } from "next/server"
import { ObjectId } from "mongodb"
import { getCollection } from "@/lib/mongodb"
import { withAuth } from "@/lib/api-auth"
import { parseObjectIdParam } from "@/lib/mongo-helpers"
import { parseJson } from "@/lib/api-helpers"
import { roomSchema } from "@/lib/schemas/room"
import { serializeRoom } from "@/lib/serializers/room"

type RouteContext = { params: Promise<{ id: string }> }

export const PUT = withAuth(
  async (req: NextRequest, _user, { params }: RouteContext) => {
    const idParsed = parseObjectIdParam((await params).id)
    if ("error" in idParsed) return idParsed.error

    const parsed = await parseJson(req, roomSchema)
    if ("error" in parsed) return parsed.error
    const { houseId, number } = parsed.data

    const house = ObjectId.isValid(houseId)
      ? await (await getCollection("houses")).findOne({ _id: new ObjectId(houseId) })
      : null
    if (!house) {
      return NextResponse.json({ error: "House not found" }, { status: 404 })
    }

    const col = await getCollection("rooms")
    if (await col.findOne({ _id: { $ne: idParsed.value }, houseId, number })) {
      return NextResponse.json({ error: "This house already has a room with this number" }, { status: 409 })
    }

    const updated = await col.findOneAndUpdate(
      { _id: idParsed.value },
      { $set: { ...parsed.data, updatedAt: new Date() } },
      { returnDocument: "after" }
    )
    if (!updated) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 })
    }
    return NextResponse.json(serializeRoom(updated, house.name))
  },
  { adminOnly: true }
)

export const DELETE = withAuth(
  async (_req: NextRequest, _user, { params }: RouteContext) => {
    const idParsed = parseObjectIdParam((await params).id)
    if ("error" in idParsed) return idParsed.error

    const contract = await (await getCollection("contracts")).findOne({ roomId: idParsed.value.toString() })
    if (contract) {
      return NextResponse.json({ error: "This room has contracts and cannot be deleted" }, { status: 409 })
    }

    const result = await (await getCollection("rooms")).deleteOne({ _id: idParsed.value })
    if (result.deletedCount === 0) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 })
    }
    return NextResponse.json({ success: true })
  },
  { adminOnly: true }
)
