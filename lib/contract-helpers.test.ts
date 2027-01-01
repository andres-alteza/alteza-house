import assert from "node:assert/strict"
import { test } from "node:test"
import { addDays, contractDuration, suggestContractEndDate } from "./contract-helpers"

test("a suggested contract covers six months of rent", () => {
  const expected = [
    ["2026-09-01", "2027-02-28"],
    ["2027-03-01", "2027-08-31"],
    ["2026-06-15", "2026-11-30"],
    // From day 16 the first month owed is the next one.
    ["2026-06-23", "2026-12-31"],
  ]
  for (const [start, end] of expected) {
    assert.equal(suggestContractEndDate(start), end)
  }
  assert.equal(suggestContractEndDate(""), "")
})

test("adding days crosses months and leap years", () => {
  assert.equal(addDays("2027-02-28", 1), "2027-03-01")
  assert.equal(addDays("2028-03-01", -1), "2028-02-29")
})

test("the duration is the exact time between both dates", () => {
  const expected = [
    ["2027-03-01", "2027-08-31", "6 meses"],
    ["2026-08-01", "2027-02-28", "7 meses"],
    ["2027-03-01", "2027-05-31", "3 meses"],
    ["2027-03-01", "2027-03-31", "1 mes"],
    ["2027-03-01", "2027-05-15", "2 meses y 15 días"],
    ["2026-06-15", "2026-12-14", "6 meses"],
    ["2027-03-01", "2027-04-01", "1 mes y 1 día"],
    ["2026-06-23", "2026-06-30", "8 días"],
    ["2027-08-31", "2028-02-28", "6 meses"],
    ["", "2027-05-31", ""],
    ["2027-05-31", "2027-03-01", ""],
  ]
  for (const [start, end, duration] of expected) assert.equal(contractDuration(start, end), duration, `${start} ${end}`)
})
