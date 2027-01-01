import { z } from "zod"

export const settingsSchema = z.object({
  adminEmails: z.array(z.string().trim().email()).default([]),
  enableNotifications: z.boolean(),
  notificationEmails: z.array(z.string().trim().email()).default([]),
  paymentDueDate: z.number().int().min(1).max(28),
  legalRepresentativeName: z.string().trim().min(1, "Legal representative name is required"),
  legalRepresentativeRole: z.string().trim().min(1, "Legal representative role is required"),
  legalRepresentativeAddress: z.string().trim().min(1, "Legal representative address is required"),
  legalRepresentativePhone: z.string().trim().min(1, "Legal representative phone is required"),
  // May be blank until filled in; generating a contract checks them.
  legalRepresentativeId: z.string().trim(),
  legalRepresentativeIdIssuePlace: z.string().trim().min(1, "ID issue place is required"),
  legalRepresentativeCity: z.string().trim().min(1, "City is required"),
  legalRepresentativeEmail: z.string().trim().email("Valid contract email is required"),
  companyName: z.string().trim().min(1, "Company name is required"),
  companyNit: z.string().trim().min(1, "Company NIT is required"),
  bankName: z.string().trim().min(1, "Bank is required"),
  bankAccountType: z.string().trim().min(1, "Bank account type is required"),
  bankAccountNumber: z.string().trim(),
})

