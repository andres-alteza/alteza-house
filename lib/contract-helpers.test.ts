import assert from "node:assert/strict"
import { test } from "node:test"
import { addDays, suggestContractEndDate, suggestDurationLabel } from "./contract-helpers"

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
    assert.equal(suggestDurationLabel(start, end), "6 meses")
  }
  assert.equal(suggestContractEndDate(""), "")
  assert.equal(suggestDurationLabel("2026-09-01", "2026-09-30"), "1 mes")
})

test("adding days crosses months and leap years", () => {
  assert.equal(addDays("2027-02-28", 1), "2027-03-01")
  assert.equal(addDays("2028-03-01", -1), "2028-02-29")
})
