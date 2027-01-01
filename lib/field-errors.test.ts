import assert from "node:assert/strict"
import { test } from "node:test"
import { DEFAULT_SETTINGS } from "./default-settings"
import { findFieldErrors } from "./field-errors"
import { houseSchema } from "./schemas/house"
import { roomSchema } from "./schemas/room"
import { settingsSchema } from "./schemas/settings"

test("a form marks every blank or wrong field, and nothing when it is correct", () => {
  const room = { houseId: "1", number: "3", description: "Texto", kitchenText: "", defaultMonthlyPrice: null, active: true }
  assert.deepEqual(findFieldErrors(roomSchema, room), {})
  assert.deepEqual(
    findFieldErrors(roomSchema, { ...room, houseId: "", number: "", description: "  ", defaultMonthlyPrice: -5 }),
    { houseId: "required", number: "required", description: "required", defaultMonthlyPrice: "invalid" }
  )
  assert.deepEqual(findFieldErrors(roomSchema, { ...room, number: "1.5" }), { number: "invalid" })

  assert.deepEqual(findFieldErrors(houseSchema, { name: "", address: " " }), { name: "required", address: "required" })
  assert.deepEqual(
    findFieldErrors(settingsSchema, { ...DEFAULT_SETTINGS, companyNit: "", legalRepresentativeEmail: "sin arroba" }),
    { companyNit: "required", legalRepresentativeEmail: "invalid" }
  )
})
