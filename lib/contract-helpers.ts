import { firstOwedMonth, monthIndex, parseYearMonth } from "@/lib/payment-periods"
import type { Contract } from "@/lib/types"

const CONTRACT_MONTHS = 6

export function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

/** Last day of the sixth month of rent: 2026-09-01 ends 2027-02-28, and 2026-06-23 (owes from July) ends 2026-12-31. */
export function suggestContractEndDate(startDate: string) {
  const first = firstOwedMonth(startDate)
  if (!first) return ""
  return new Date(Date.UTC(first.year, first.month - 1 + CONTRACT_MONTHS, 0)).toISOString().slice(0, 10)
}

/** "6 meses": the months of rent between both dates. */
export function suggestDurationLabel(startDate: string, endDate: string) {
  const first = firstOwedMonth(startDate)
  const last = parseYearMonth(endDate)
  if (!first || !last) return ""
  const months = monthIndex(last) - monthIndex(first) + 1
  if (months < 1) return ""
  return months === 1 ? "1 mes" : `${months} meses`
}

/** The contract that says who lives in the room now: the latest one that is not finished. */
export function currentRoomContract(contracts: Contract[], roomId: string) {
  return contracts
    .filter((contract) => contract.roomId === roomId && contract.status !== "finished")
    .sort((a, b) => b.startDate.localeCompare(a.startDate))[0]
}
