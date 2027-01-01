import assert from "node:assert/strict"
import { beforeEach, after, before, test } from "node:test"
import { ObjectId } from "mongodb"
import { NextRequest } from "next/server"
import { PUT as updateContract } from "../app/api/contracts/[id]/route"
import { POST as regenerateContract } from "../app/api/contracts/[id]/regenerate/route"
import { POST as signContract } from "../app/api/contracts/[id]/sign/route"
import { POST as generateContracts } from "../app/api/contracts/generate/route"
import { POST as createContract } from "../app/api/contracts/route"
import { DELETE as deleteRoom, PUT as updateRoom } from "../app/api/rooms/[id]/route"
import { GET as listRooms, POST as createRoom } from "../app/api/rooms/route"
import { setAuthenticateRequestForTests, type AuthenticatedUser } from "./api-auth"
import { SETTINGS_ID, invalidateAppSettingsCache } from "./app-settings"
import { contractFixtures } from "./contract-fixtures"
import { memoryCollections, type MemoryDoc } from "./memory-collections"
import { pdfBytes, startMockS3 } from "./mock-s3-server"
import { setCollectionGetterForTests } from "./mongodb"
import { readPdf } from "./read-pdf"
import { buildContractObjectKey, resetS3Client } from "./s3"

const admin: AuthenticatedUser = { uid: "admin", email: "admin@test.local", role: "admin" }
const BUCKET = "local-contracts"

let mockS3: Awaited<ReturnType<typeof startMockS3>>
let db: Record<string, MemoryDoc[]>
let user = admin

before(async () => {
  mockS3 = await startMockS3()
  process.env.AWS_REGION = "test-1"
  process.env.S3_BUCKET = BUCKET
  process.env.S3_PREFIX = "stage"
  process.env.S3_ENDPOINT = mockS3.endpoint
  process.env.AWS_ACCESS_KEY_ID = "test"
  process.env.AWS_SECRET_ACCESS_KEY = "test-key" // pragma: allowlist secret
  resetS3Client()
  setAuthenticateRequestForTests(async () => ({ user }))
})

after(async () => {
  setAuthenticateRequestForTests(null)
  setCollectionGetterForTests(null)
  resetS3Client()
  delete process.env.S3_ENDPOINT
  await mockS3.close()
})

/** The 12 rooms, each with a tenant and an approved contract that ends on 2027-02-28. */
beforeEach(() => {
  user = admin
  db = { houses: [], rooms: [], tenants: [], contracts: [], settings: [] }
  const houseIds = new Map<string, ObjectId>()
  for (const { settings, house, room, tenant } of contractFixtures()) {
    if (db.settings.length === 0) db.settings.push({ _id: SETTINGS_ID, ...settings })
    if (!houseIds.has(house.id)) {
      houseIds.set(house.id, new ObjectId())
      db.houses.push({ ...house, _id: houseIds.get(house.id) })
    }
    const houseId = houseIds.get(house.id)!.toString()
    const roomId = new ObjectId()
    const tenantId = new ObjectId()
    db.rooms.push({ ...room, _id: roomId, houseId })
    db.tenants.push({ ...tenant, _id: tenantId, houseId })
    db.contracts.push({
      _id: new ObjectId(),
      tenantId: tenantId.toString(),
      tenantName: tenant.name,
      houseId,
      houseName: house.name,
      roomId: roomId.toString(),
      roomNumber: room.number,
      startDate: "2026-09-01",
      endDate: "2027-02-28",
      monthlyPrice: room.defaultMonthlyPrice,
      status: "approved",
      pdfUrl: "old.pdf",
      signedPdfUrl: "old-signed.pdf",
    })
  }
  invalidateAppSettingsCache()
  setCollectionGetterForTests(memoryCollections(db))
})

function request(method: string, body?: unknown) {
  return new NextRequest("http://localhost/api/test", {
    method,
    headers: { "content-type": "application/json", authorization: "Bearer test-token" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

const params = (id: unknown = "") => ({ params: Promise.resolve({ id: String(id) }) })

function renewal(index: number, changes: Record<string, unknown> = {}) {
  return {
    roomId: String(db.rooms[index]._id),
    tenantId: String(db.tenants[index]._id),
    startDate: "2027-03-01",
    endDate: "2027-08-31",
    monthlyPrice: db.rooms[index].defaultMonthlyPrice,
    signingDate: "2027-03-01",
    ...changes,
  }
}

async function generate(...contracts: unknown[]) {
  const response = await generateContracts(request("POST", { contracts }), params())
  return { status: response.status, body: await response.json() }
}

async function storedPdf(objectKey: string) {
  const response = await fetch(`${mockS3.endpoint}/${BUCKET}/${objectKey}`)
  return Buffer.from(await response.arrayBuffer()).subarray(0, 5).toString()
}

async function storedPdfText(objectKey: string) {
  const response = await fetch(`${mockS3.endpoint}/${BUCKET}/${objectKey}`)
  const pages = await readPdf(new Uint8Array(await response.arrayBuffer()))
  return pages.map((page) => page.text).join(" ").replace(/\s+/g, " ")
}

test("renews one room, next to the approved contract, and the tenant signs and the admin approves it", async () => {
  const { status, body } = await generate(renewal(0))
  assert.equal(status, 201)
  const [created] = body
  assert.equal(created.status, "ready_to_sign")
  assert.equal(created.houseName, db.houses[0].name)
  assert.equal(created.roomNumber, 1)
  assert.equal(created.tenantName, db.tenants[0].name)
  assert.equal(await storedPdf(created.pdfUrl), "%PDF-")
  assert.equal(db.contracts[0].status, "approved")
  assert.equal(db.contracts[0].endDate, "2027-02-28")

  user = { uid: "tenant", email: db.tenants[0].email, role: "tenant" }
  const signedKey = buildContractObjectKey(created.tenantId, created.id, "signed")
  await fetch(`${mockS3.endpoint}/${BUCKET}/${signedKey}`, {
    method: "PUT",
    headers: { "content-type": "application/pdf" },
    body: pdfBytes(),
  })
  const signed = await signContract(request("POST", { signedPdfUrl: signedKey }), params(created.id))
  assert.equal(signed.status, 200, await signed.clone().text())
  assert.equal((await signed.json()).status, "signed")

  user = admin
  const approved = await updateContract(request("PUT", { status: "approved" }), params(created.id))
  assert.equal(approved.status, 200, await approved.clone().text())
  assert.equal((await approved.json()).status, "approved")
})

test("renews all 12 rooms at once", async () => {
  const { status, body } = await generate(...db.rooms.map((_, index) => renewal(index)))
  assert.equal(status, 201)
  assert.equal(body.length, 12)
  assert.equal(new Set(body.map((contract: { pdfUrl: string }) => contract.pdfUrl)).size, 12)
  for (const contract of body) assert.equal(await storedPdf(contract.pdfUrl), "%PDF-")
  assert.equal(db.contracts.length, 24)
})

test("a new tenant takes one room, and guardian data typed in the form is saved on the tenant", async () => {
  const tenantId = new ObjectId()
  db.tenants.push({
    ...db.tenants[0],
    _id: tenantId,
    name: "Nueva Inquilina",
    email: "nueva@example.com",
    guardianIdIssuePlace: "",
    guardianCity: "",
  })
  const row = renewal(0, { tenantId: tenantId.toString() })

  const missing = await generate(row)
  assert.equal(missing.status, 400)
  assert.deepEqual(missing.body.errors, [
    { index: 0, field: "guardianIdIssuePlace", code: "required" },
    { index: 0, field: "guardianCity", code: "required" },
  ])

  const { status } = await generate({ ...row, guardianIdIssuePlace: "Tunja", guardianCity: "Paipa", guardianEmail: "" })
  assert.equal(status, 201)
  const saved = db.tenants.find((tenant) => tenant._id === tenantId)
  assert.equal(saved?.guardianIdIssuePlace, "Tunja")
  assert.equal(saved?.guardianCity, "Paipa")
})

test("replacing a tenant before the contract ends shortens the old contract", async () => {
  const tenantId = new ObjectId()
  db.tenants.push({ ...db.tenants[0], _id: tenantId, email: "nueva@example.com" })
  const row = renewal(0, { tenantId: tenantId.toString(), startDate: "2090-01-01", endDate: "2090-06-30" })
  db.contracts[0].endDate = "2090-03-31"

  const blocked = await generate(row)
  assert.equal(blocked.status, 409)
  assert.deepEqual(blocked.body.errors, [{ index: 0, field: "startDate", code: "roomOverlap" }])

  const { status } = await generate({ ...row, endCurrentContract: true })
  assert.equal(status, 201)
  assert.equal(db.contracts[0].endDate, "2089-12-31")
  assert.equal(db.contracts[0].status, "approved", "its remaining months are still charged")
})

test("a room or tenant that is taken in those dates gives 409 and saves nothing", async () => {
  const sameTenant = await generate(renewal(0, { startDate: "2027-02-01" }))
  assert.equal(sameTenant.status, 409)
  assert.deepEqual(sameTenant.body.errors, [{ index: 0, field: "startDate", code: "tenantOverlap" }])

  const sameRoomTwice = await generate(renewal(0), renewal(1, { roomId: String(db.rooms[0]._id) }))
  assert.equal(sameRoomTwice.status, 409)
  assert.deepEqual(sameRoomTwice.body.errors, [{ index: 1, field: "startDate", code: "roomOverlap" }])

  const sameTenantTwice = await generate(renewal(0), renewal(1, { tenantId: String(db.tenants[0]._id) }))
  assert.equal(sameTenantTwice.status, 409)
  assert.deepEqual(sameTenantTwice.body.errors, [{ index: 1, field: "startDate", code: "tenantOverlap" }])
  assert.equal(db.contracts.length, 12)
})

test("missing and wrong fields are reported on their row", async () => {
  const empty = await generate(renewal(0), renewal(1, { monthlyPrice: null, startDate: "" }))
  assert.equal(empty.status, 400)
  assert.deepEqual(
    new Set(empty.body.errors.map((error: { index: number; field: string }) => `${error.index} ${error.field}`)),
    new Set(["1 startDate", "1 monthlyPrice"])
  )

  const reversed = await generate(renewal(0, { endDate: "2027-01-01" }))
  assert.deepEqual(reversed.body.errors, [{ index: 0, field: "endDate", code: "endBeforeStart" }])

  db.settings[0].bankAccountNumber = ""
  invalidateAppSettingsCache()
  const settings = await generate(renewal(0))
  assert.deepEqual(settings.body.errors, [{ index: 0, field: "roomId", code: "settingsIncomplete" }])
  assert.equal(db.contracts.length, 12)
})

test("a PDF can be regenerated only while the generated contract is not signed", async () => {
  const { body } = await generate(renewal(0))
  const again = await regenerateContract(request("POST"), params(body[0].id))
  assert.equal(again.status, 200)
  assert.equal(await storedPdf((await again.json()).pdfUrl), "%PDF-")

  const uploaded = await regenerateContract(request("POST"), params(db.contracts[0]._id))
  assert.equal(uploaded.status, 400)
})

test("a regenerated PDF states the new dates, their real duration and the new signing date", async () => {
  const { body } = await generate(renewal(0))
  assert.match(await storedPdfText(body[0].pdfUrl), /6 meses contados a partir del 01 de marzo de 2027/)

  const changes = { endDate: "2027-05-31", signingDate: "2027-02-20" }
  assert.equal((await updateContract(request("PUT", changes), params(body[0].id))).status, 200)
  const again = await regenerateContract(request("POST"), params(body[0].id))
  const text = await storedPdfText((await again.json()).pdfUrl)
  assert.match(text, /Duración del contrato 3 meses/)
  assert.match(text, /3 meses contados a partir del 01 de marzo de 2027/)
  assert.match(text, /terminará el día 31 de mayo de 2027/)
  assert.match(text, /a los 20 de febrero de 2027/)
  assert.ok(!text.includes("6 meses contados"))
})

test("when the new contract cannot be saved, the old contract and the tenant stay untouched", async (t) => {
  const tenantId = new ObjectId()
  db.tenants.push({ ...db.tenants[0], _id: tenantId, email: "nueva@example.com", guardianCity: "" })
  db.contracts[0].endDate = "2090-03-31"
  const before = JSON.stringify([db.contracts, db.tenants])

  const getCollection = memoryCollections(db)
  setCollectionGetterForTests((async (name: string) => {
    const collection = (await getCollection(name)) as object
    const insertMany = async () => {
      throw new Error("insert failed")
    }
    return name === "contracts" ? { ...collection, insertMany } : collection
  }) as never)
  t.after(() => setCollectionGetterForTests(null))

  const row = renewal(0, {
    tenantId: tenantId.toString(),
    startDate: "2090-01-01",
    endDate: "2090-06-30",
    guardianCity: "Paipa",
    endCurrentContract: true,
  })
  await generate(row).then(
    ({ status }) => assert.ok(status >= 500),
    (error) => assert.match(error.message, /insert failed/)
  )
  assert.equal(JSON.stringify([db.contracts, db.tenants]), before)
})

test("a contract added by hand also respects the room's dates", async () => {
  const tenantId = new ObjectId()
  db.tenants.push({ ...db.tenants[0], _id: tenantId })
  const contract = {
    tenantId: tenantId.toString(),
    tenantName: "Otra",
    roomId: String(db.rooms[0]._id),
    startDate: "2027-02-01",
    endDate: "2027-07-31",
    monthlyPrice: 100000,
  }
  assert.equal((await createContract(request("POST", contract), params())).status, 409)

  const created = await createContract(request("POST", { ...contract, startDate: "2027-03-01" }), params())
  assert.equal(created.status, 201)
  assert.equal((await created.json()).roomNumber, 1)
})

test("rooms: admin CRUD, one number per house, no delete with contracts, admins only", async () => {
  const { houseId } = db.rooms[0]
  const room = { houseId, number: 20, description: "Habitación de prueba", defaultMonthlyPrice: 400000 }

  const created = await createRoom(request("POST", room), params())
  assert.equal(created.status, 201)
  const { id, houseName } = await created.json()
  assert.equal(houseName, db.houses[0].name)
  assert.equal((await createRoom(request("POST", room), params())).status, 409)

  assert.equal((await updateRoom(request("PUT", { ...room, number: 1 }), params(id))).status, 409)
  const updated = await updateRoom(request("PUT", { ...room, number: 21 }), params(id))
  assert.equal((await updated.json()).number, 21)
  assert.equal((await (await listRooms(request("GET"), params())).json()).length, 13)

  assert.equal((await deleteRoom(request("DELETE"), params(db.rooms[0]._id))).status, 409)
  assert.equal((await deleteRoom(request("DELETE"), params(id))).status, 200)

  user = { uid: "tenant", email: db.tenants[0].email, role: "tenant" }
  assert.equal((await listRooms(request("GET"), params())).status, 403)
  assert.equal((await createRoom(request("POST", room), params())).status, 403)
  assert.equal((await generate(renewal(0))).status, 403)
})
