import assert from "node:assert/strict"
import { test } from "node:test"
import { ObjectId } from "mongodb"
import { SEED_HOUSES } from "../scripts/rooms-seed-data"
import { seedRooms, shouldApply } from "../scripts/seed-rooms-and-backfill"
import { SETTINGS_ID } from "./app-settings"
import { memoryCollections, type MemoryDoc } from "./memory-collections"
import { setCollectionGetterForTests } from "./mongodb"

test("seed: the dry run writes nothing, and a second run changes nothing", async (t) => {
  const contractIds = SEED_HOUSES.flatMap((house) => house.rooms.map((room) => room.contractId))
  const db: Record<string, MemoryDoc[]> = {
    houses: [
      { _id: new ObjectId(), name: "15 de Mayo", address: "Carrera 1", prohibitCigaretteInClause15: false, guarantorUsesTenantName: false },
      { _id: new ObjectId(), name: "Altos de Canapro", address: "Carrera 2", city: "Ciudad escrita a mano", prohibitCigaretteInClause15: false, guarantorUsesTenantName: false },
    ],
    rooms: [],
    tenants: contractIds.map(() => ({ _id: new ObjectId(), guardianIdNumber: "123" })),
    contracts: [],
    settings: [{ _id: SETTINGS_ID, legalRepresentativeAddress: "Dg 67 N 1a - 74 Apto 406 Torre B2" }],
  }
  db.contracts = contractIds.map((id, index) => ({
    _id: new ObjectId(id),
    tenantId: String(db.tenants[index]._id),
    monthlyPrice: 1,
    status: "approved",
    pdfUrl: "draft.pdf",
    signedPdfUrl: "signed.pdf",
  }))
  setCollectionGetterForTests(memoryCollections(db))
  t.after(() => setCollectionGetterForTests(null))

  const privateData = {
    settings: { legalRepresentativeId: "1", bankAccountNumber: "2" },
    guardians: { [contractIds[0]]: { guardianIdIssuePlace: "Tunja", guardianCity: "Paipa" } },
    guardianIdCorrections: {
      [contractIds[0]]: { from: "123", to: "999" },
      [contractIds[1]]: { from: "456", to: "888" },
    },
  }
  const lines: string[] = []
  const run = (apply: boolean) => seedRooms({ apply, privateData, log: (line) => lines.push(line) })

  const before = structuredClone(JSON.stringify(db))
  const dryRun = await run(false)
  assert.equal(JSON.stringify(db), before)

  assert.ok(lines.some((line) => line.includes("house 15 de Mayo") && line.includes("prohibitCigaretteInClause15=true")))
  assert.ok(lines.some((line) => line.includes("Canapro") && line.includes("guarantorUsesTenantName=true")))

  const first = await run(true)
  assert.equal(first.changes, dryRun.changes)
  assert.equal(db.rooms.length, 12)
  assert.deepEqual(
    db.houses.map((house) => [house.prohibitCigaretteInClause15, house.guarantorUsesTenantName]),
    [
      [true, false],
      [false, true],
    ]
  )
  assert.equal(db.houses[1].city, "Ciudad escrita a mano")
  assert.match(db.settings[0].legalRepresentativeAddress, /Edificio Ventus/)
  assert.equal(db.contracts[11].roomNumber, 8)
  assert.equal(db.contracts[11].roomId, String(db.rooms[11]._id))
  for (const contract of db.contracts) {
    assert.deepEqual(
      [contract.monthlyPrice, contract.status, contract.pdfUrl, contract.signedPdfUrl],
      [1, "approved", "draft.pdf", "signed.pdf"]
    )
  }
  assert.equal(db.tenants[0].guardianCity, "Paipa")
  assert.ok(lines.some((line) => line.startsWith("correct") && line.endsWith("guardianIdNumber 123 -> 999")))
  assert.deepEqual(
    db.tenants.map((tenant) => tenant.guardianIdNumber),
    ["999", ...Array(11).fill("123")],
    "only the listed tenant with the wrong number is corrected"
  )
  assert.ok(lines.some((line) => line.includes("neither the wrong nor the corrected one")))

  db.rooms[0].description = "Texto editado en Habitaciones"
  const afterFirst = JSON.stringify(db)
  assert.equal((await run(true)).changes, 0)
  assert.equal(JSON.stringify(db), afterFirst)
})

test("seed: only --apply writes, and no option is a dry run", () => {
  assert.equal(shouldApply([]), false)
  assert.equal(shouldApply(["--private-data", "file.json"]), false)
  assert.equal(shouldApply(["--dry-run"]), false)
  assert.equal(shouldApply(["--apply"]), true)
  assert.throws(() => shouldApply(["--apply", "--dry-run"]))
})
