export interface House {
  id: string
  name: string
  address: string
  neighborhood: string
  city: string
  servicesText: string
  /** Shared areas inventory. `{{room_kitchen_text}}` is replaced by each room's kitchen text. */
  commonInventoryText: string
  commonInventoryItem2Text: string
  prohibitCigaretteInClause15: boolean
  guarantorUsesTenantName: boolean
}

export interface Room {
  id: string
  houseId: string
  houseName: string
  number: number
  description: string
  kitchenText: string
  defaultMonthlyPrice: number | null
  active: boolean
}

export interface Tenant {
  id: string
  name: string
  email: string
  phone: string
  tenantTypeId: string
  tenantIdNumber: string
  houseId: string
  houseName: string
  parentName: string
  parentId?: string
  parentAddress: string
  parentPhone: string
  guardianTypeId: string
  guardianIdNumber: string
  guardianIdIssuePlace?: string
  guardianCity?: string
  /** Blank means the contract uses the tenant's own email. */
  guardianEmail?: string
}

export interface TenantAuthProvisioning {
  firebaseUserCreated: boolean
  passwordResetEmailSent?: boolean
}

export type CreateTenantResponse = Tenant & {
  auth?: TenantAuthProvisioning
}

export interface Contract {
  id: string
  tenantId: string
  tenantName: string
  startDate: string
  endDate: string
  monthlyPrice: number
  status: "ready_to_sign" | "signed" | "approved" | "finished"
  pdfUrl: string
  signedPdfUrl?: string
  houseId?: string
  houseName?: string
  roomId?: string
  roomNumber?: number
  durationLabel?: string
  signingDate?: string
  generatedAt?: string
}

export interface PaymentProofAttachment {
  objectKey: string
  filename: string
  contentType: string
  uploadedAt?: string
  size?: number
}

export interface Payment {
  id: string
  tenantId: string
  tenantName: string
  tenantEmail: string
  contractId: string
  houseName: string
  month: number
  year: number
  amount: number
  state: "pending" | "approved"
  proofAttachments: PaymentProofAttachment[]
  receiptUrl?: string
  createdAt: string
}

export interface Settings {
  adminEmails: string[]
  enableNotifications: boolean
  notificationEmails: string[]
  paymentDueDate: number
  legalRepresentativeName: string
  legalRepresentativeRole: string
  legalRepresentativeAddress: string
  legalRepresentativePhone: string
  legalRepresentativeId: string
  legalRepresentativeIdIssuePlace: string
  legalRepresentativeCity: string
  legalRepresentativeEmail: string
  companyName: string
  companyNit: string
  bankName: string
  bankAccountType: string
  bankAccountNumber: string
}

export type HouseInput = Omit<House, "id">
export type RoomInput = Omit<Room, "id" | "houseName">

export type CreateTenantInput = Omit<Tenant, "id">
export type UpdateTenantInput = Omit<Tenant, "id">

export type CreateContractInput = Pick<
  Contract,
  "tenantId" | "tenantName" | "startDate" | "endDate" | "monthlyPrice" | "roomId"
>

export type GenerateContractInput = {
  roomId: string
  tenantId: string
  startDate: string
  endDate: string
  monthlyPrice: number
  durationLabel: string
  signingDate: string
  guardianIdIssuePlace?: string
  guardianCity?: string
  guardianEmail?: string
  /** End the room's current approved contract the day before this one starts. */
  endCurrentContract?: boolean
}

export type GenerateContractError = {
  /** Position of the contract in the request. */
  index: number
  field: keyof GenerateContractInput
  code: string
}

export type UpdateContractInput = Partial<
  Pick<
    Contract,
    "tenantId" | "tenantName" | "startDate" | "endDate" | "monthlyPrice" | "status" | "pdfUrl" | "signedPdfUrl"
  >
>

export type CreatePaymentInput = Pick<
  Payment,
  | "tenantId"
  | "tenantName"
  | "tenantEmail"
  | "contractId"
  | "houseName"
  | "month"
  | "year"
  | "amount"
  | "proofAttachments"
>

export type UpdatePaymentStateInput = {
  state?: Payment["state"]
  receiptUrl?: string
}

export type UpdatePaymentInput = {
  state?: Payment["state"]
  receiptUrl?: string
  month?: number
  year?: number
  proofAttachments?: PaymentProofAttachment[]
}

