import { firstOwedMonth } from "@/lib/payment-periods"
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

/** The exact time between both dates, counting both days: "6 meses", or "2 meses y 15 días". */
export function contractDuration(startDate: string, endDate: string) {
  if (!startDate || !endDate || endDate < startDate) return ""
  const [year, month, day] = startDate.split("-").map(Number)
  const dayAfterEnd = addDays(endDate, 1)
  /** The same day some months later, or the last day of a shorter month. */
  const monthsLater = (count: number) => {
    const lastDay = new Date(Date.UTC(year, month + count, 0)).getUTCDate()
    return new Date(Date.UTC(year, month - 1 + count, Math.min(day, lastDay))).toISOString().slice(0, 10)
  }
  let months = 0
  while (monthsLater(months + 1) <= dayAfterEnd) months += 1
  const days = (Date.parse(dayAfterEnd) - Date.parse(monthsLater(months))) / 86_400_000
  return [
    months > 0 && (months === 1 ? "1 mes" : `${months} meses`),
    days > 0 && (days === 1 ? "1 día" : `${days} días`),
  ]
    .filter(Boolean)
    .join(" y ")
}

/** The contract that says who lives in the room now: the latest one that is not finished. */
export function currentRoomContract(contracts: Contract[], roomId: string) {
  return contracts
    .filter((contract) => contract.roomId === roomId && contract.status !== "finished")
    .sort((a, b) => b.startDate.localeCompare(a.startDate))[0]
}
