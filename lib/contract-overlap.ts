import { NextResponse } from "next/server"
import type { ObjectId } from "mongodb"
import { getCollection } from "@/lib/mongodb"

const ACTIVE_STATUSES = ["ready_to_sign", "signed", "approved"]

export type ContractOverlap = "tenant" | "room"

/** Says whether the tenant, or else the room, already has an active contract in these dates. */
export async function findContractOverlap(params: {
  tenantId: string
  roomId?: string
  startDate: string
  endDate: string
  excludeId?: ObjectId
}): Promise<ContractOverlap | null> {
  const col = await getCollection("contracts")
  const active = {
    status: { $in: ACTIVE_STATUSES },
    startDate: { $lte: params.endDate },
    endDate: { $gte: params.startDate },
    ...(params.excludeId ? { _id: { $ne: params.excludeId } } : {}),
  }
  if (await col.findOne({ ...active, tenantId: params.tenantId })) return "tenant"
  if (params.roomId && (await col.findOne({ ...active, roomId: params.roomId }))) return "room"
  return null
}

export function overlapResponse(overlap: ContractOverlap) {
  const subject = overlap === "tenant" ? "Tenant" : "Room"
  return NextResponse.json({ error: `${subject} already has an active contract in this period` }, { status: 409 })
}
