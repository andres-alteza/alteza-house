import { z } from "zod"
import { optionalEmailSchema } from "@/lib/schemas/tenant"

export const createContractSchema = z.object({
  tenantId: z.string().trim().min(1, "Tenant is required"),
  tenantName: z.string().trim().min(1, "Tenant name is required"),
  startDate: z.string().trim().min(1, "Start date is required"),
  endDate: z.string().trim().min(1, "End date is required"),
  monthlyPrice: z.coerce.number().finite().positive("Monthly price must be > 0"),
  roomId: z.string().trim().optional(),
})

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
  })

const generateContractSchema = z.object({
  roomId: z.string().trim().min(1),
  tenantId: z.string().trim().min(1),
  startDate: dateSchema,
  endDate: dateSchema,
  monthlyPrice: z.number().int().positive(),
  durationLabel: z.string().trim().min(1),
  signingDate: dateSchema,
  guardianIdIssuePlace: z.string().trim().optional(),
  guardianCity: z.string().trim().optional(),
  guardianEmail: optionalEmailSchema.optional(),
  endCurrentContract: z.boolean().optional(),
})

export const generateContractsSchema = z.object({
  contracts: z.array(generateContractSchema).min(1).max(50),
})

const contractStatusSchema = z.enum(["ready_to_sign", "signed", "approved", "finished"])

export const updateContractSchema = createContractSchema
  .omit({ roomId: true })
  .partial()
  .extend({
    status: contractStatusSchema.optional(),
    pdfUrl: z.string().trim().optional(),
    signedPdfUrl: z.string().trim().optional(),
  })

