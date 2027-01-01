import type { Room } from "@/lib/types"

/** The house name is read from the house, so renaming a house never leaves rooms behind. */
export function serializeRoom(doc: any, houseName: string): Room {
  return {
    id: doc._id.toString(),
    houseId: doc.houseId ?? "",
    houseName,
    number: doc.number ?? 0,
    description: doc.description ?? "",
    kitchenText: doc.kitchenText ?? "",
    defaultMonthlyPrice: doc.defaultMonthlyPrice ?? null,
    active: doc.active ?? true,
  }
}
