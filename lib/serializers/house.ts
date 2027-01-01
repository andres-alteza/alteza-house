import type { House } from "@/lib/types"

export function serializeHouse(doc: any): House {
  return {
    id: doc._id.toString(),
    name: doc.name ?? "",
    address: doc.address ?? "",
    neighborhood: doc.neighborhood ?? "",
    city: doc.city ?? "",
    servicesText: doc.servicesText ?? "",
    commonInventoryText: doc.commonInventoryText ?? "",
    commonInventoryItem2Text: doc.commonInventoryItem2Text ?? "",
    prohibitCigaretteInClause15: doc.prohibitCigaretteInClause15 ?? false,
    guarantorUsesTenantName: doc.guarantorUsesTenantName ?? false,
  }
}
