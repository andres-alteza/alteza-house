import { z } from "zod"

export const roomSchema = z.object({
  houseId: z.string().trim().min(1, "House is required"),
  number: z.coerce.number().int().positive("Room number must be > 0"),
  description: z.string().trim().min(1, "Description is required"),
  kitchenText: z.string().trim().default(""),
  defaultMonthlyPrice: z.number().finite().positive("Price must be > 0").nullable().default(null),
  active: z.boolean().default(true),
})
