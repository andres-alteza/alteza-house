import { ObjectId } from "mongodb"
import { getCollection } from "@/lib/mongodb"
import { serializeHouse } from "@/lib/serializers/house"
import { serializeRoom } from "@/lib/serializers/room"
import type { House, Room } from "@/lib/types"

export type RoomWithHouse = { room: Room; house: House }

export async function findRoomWithHouse(roomId: string): Promise<RoomWithHouse | null> {
  if (!ObjectId.isValid(roomId)) return null
  const room = await (await getCollection("rooms")).findOne({ _id: new ObjectId(roomId) })
  if (!room || !ObjectId.isValid(room.houseId)) return null
  const house = await (await getCollection("houses")).findOne({ _id: new ObjectId(room.houseId) })
  if (!house) return null
  return { room: serializeRoom(room, house.name), house: serializeHouse(house) }
}

/** House and room saved on a contract, so it stays correct if the tenant moves later. */
export function roomSnapshot({ room, house }: RoomWithHouse) {
  return { houseId: house.id, houseName: house.name, roomId: room.id, roomNumber: room.number }
}
