import { readFileSync } from "node:fs"
import { SEED_HOUSES } from "@/scripts/rooms-seed-data"
import { suggestDurationLabel } from "@/lib/contract-helpers"
import { DEFAULT_SETTINGS } from "@/lib/default-settings"
import type { ContractPdfData } from "@/lib/contract-template"

type RealData = {
  settings: { legalRepresentativeId: string; bankAccountNumber: string }
  houseAddresses: string[]
  /** By the contract ID of each seeded room. */
  people: Record<string, Partial<ContractPdfData["tenant"]> & { startDate: string; endDate: string; signingDate: string }>
}

/**
 * One contract for each of the 12 seeded rooms. People are made up because this repo is public.
 * CONTRACT_FIXTURES_FILE can point to a private file, outside the repo, with the real ones.
 */
export function contractFixtures(): ContractPdfData[] {
  const file = process.env.CONTRACT_FIXTURES_FILE
  const real: RealData | null = file ? JSON.parse(readFileSync(file, "utf8")) : null

  return SEED_HOUSES.flatMap(({ fields, rooms }, houseIndex) => {
    const houseName = ["15 de mayo", "Altos de Canapro"][houseIndex]
    const houseId = `house-${houseIndex + 1}`
    return rooms.map(({ contractId, ...room }) => {
      const id = `${houseIndex + 1}-${room.number}`
      const { startDate, endDate, signingDate, ...person } = real?.people[contractId] ?? {
        startDate: "2026-09-01",
        endDate: "2027-02-28",
        signingDate: "2026-09-01",
      }
      return {
        settings: {
          ...DEFAULT_SETTINGS,
          ...(real?.settings ?? { legalRepresentativeId: "1000000001", bankAccountNumber: "00000000001" }),
        },
        house: {
          ...fields,
          id: houseId,
          name: houseName,
          address: real?.houseAddresses[houseIndex] ?? `Carrera ${houseIndex + 1} # 10-20`,
        },
        room: { ...room, id: `room-${id}`, houseId, houseName, active: true },
        tenant: {
          id: `tenant-${id}`,
          name: `Inquilina Núñez ${id}`,
          email: `inquilina.${id}@example.com`,
          phone: "3000000000",
          tenantTypeId: "CC",
          tenantIdNumber: "1000000002",
          houseId,
          houseName,
          parentName: `Acudiente Peña ${id}`,
          parentAddress: "Calle 1 # 2-3",
          parentPhone: "3000000001",
          guardianTypeId: "CC",
          guardianIdNumber: "1000000003",
          guardianIdIssuePlace: "Chiquinquirá",
          guardianCity: "Duitama",
          guardianEmail: "",
          ...person,
        },
        terms: {
          startDate,
          endDate,
          signingDate,
          monthlyPrice: room.defaultMonthlyPrice,
          durationLabel: suggestDurationLabel(startDate, endDate),
        },
      }
    })
  })
}
