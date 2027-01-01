import { z } from "zod"

const houseFields = z.object({
  name: z.string().trim().min(1, "Name is required"),
  address: z.string().trim().min(1, "Address is required"),
  neighborhood: z.string().trim(),
  city: z.string().trim(),
  servicesText: z.string().trim(),
  commonInventoryText: z.string().trim(),
  commonInventoryItem2Text: z.string().trim(),
  prohibitCigaretteInClause15: z.boolean(),
  guarantorUsesTenantName: z.boolean(),
})

/** Contract fields may be left out, so a caller that only sends name and address does not erase them. */
export const houseSchema = houseFields.partial().required({ name: true, address: true })
