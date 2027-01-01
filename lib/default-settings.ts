import type { Settings } from "@/lib/types"

// Bootstrap admins that should always be treated as admin users.
// This prevents lock-outs if the DB settings document is missing/outdated.
export const BOOTSTRAP_ADMIN_EMAILS = ["andres@alteza.pro", "angela@alteza.pro"]

export const DEFAULT_SETTINGS: Settings = {
  adminEmails: [...BOOTSTRAP_ADMIN_EMAILS],
  enableNotifications: true,
  notificationEmails: [],
  paymentDueDate: 5,
  legalRepresentativeName: "Andrés José Sebastián Rincón González",
  legalRepresentativeRole: "Representante legal Alteza Enterprise SAS",
  legalRepresentativeAddress: "Dg 67 N° 1a-74, Edificio Ventus, Torre B2 Apto 406",
  legalRepresentativePhone: "300 789 4833",
  // This repo is public: the personal ID and the bank account live only in the database.
  legalRepresentativeId: "",
  legalRepresentativeIdIssuePlace: "Duitama",
  legalRepresentativeCity: "Tunja",
  legalRepresentativeEmail: "andres@alteza.pro",
  companyName: "ALTEZA ENTERPRISE SAS",
  companyNit: "901713086",
  bankName: "Bancolombia",
  bankAccountType: "Ahorros",
  bankAccountNumber: "",
}
