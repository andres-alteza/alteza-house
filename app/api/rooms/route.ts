import { NextRequest, NextResponse } from "next/server"
import { ObjectId } from "mongodb"
import { getCollection } from "@/lib/mongodb"
import { withAuth } from "@/lib/api-auth"
import { parseJson } from "@/lib/api-helpers"
import { roomSchema } from "@/lib/schemas/room"
import { serializeRoom } from "@/lib/serializers/room"

export const GET = withAuth(
  async () => {
    const [rooms, houses] = await Promise.all([
      (await getCollection("rooms")).find({}).sort({ houseId: 1, number: 1 }).toArray(),
      (await getCollection("houses")).find({}).toArray(),
    ])
    const houseNames = new Map(houses.map((house) => [house._id.toString(), String(house.name ?? "")]))

    return NextResponse.json(
      rooms
        .map((room) => serializeRoom(room, houseNames.get(room.houseId) ?? ""))
        .sort((a, b) => a.houseName.localeCompare(b.houseName) || a.number - b.number)
    )
  },
  { adminOnly: true }
)

export const POST = withAuth(
  async (req: NextRequest) => {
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
    if (await col.findOne({ houseId, number })) {
      return NextResponse.json({ error: "This house already has a room with this number" }, { status: 409 })
    }

    const room = { ...parsed.data, createdAt: new Date() }
    const result = await col.insertOne(room)
    return NextResponse.json(serializeRoom({ _id: result.insertedId, ...room }, house.name), { status: 201 })
  },
  { adminOnly: true }
)
