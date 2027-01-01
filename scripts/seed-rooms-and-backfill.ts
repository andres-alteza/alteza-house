/**
 * Creates the 12 rooms, fills the contract text of both houses, and links the current contracts to their rooms.
 * Safe to run again: it fills blanks, sets the two contract switches of each house to the seed values, and applies the
 * listed guardian ID corrections. It never changes other text, prices or statuses already in the database.
 * Without --apply it is a dry run: it shows the changes and writes nothing.
 *
 *   npx tsx scripts/seed-rooms-and-backfill.ts --dry-run --private-data rooms-seed-private.json
 *   npx tsx scripts/seed-rooms-and-backfill.ts --apply   --private-data rooms-seed-private.json
 *
 * Needs MONGODB_URI. The private file holds the personal data that cannot be in this repo:
 *   settings:              { legalRepresentativeId, bankAccountNumber }
 *   guardians:             contract ID -> { guardianIdIssuePlace, guardianCity, guardianEmail }
 *   guardianIdCorrections: contract ID -> { from, to }. Written only while the app still has the wrong number.
 */
import { readFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { ObjectId } from "mongodb"
import { SETTINGS_ID, type SettingsDoc } from "@/lib/app-settings"
import { DEFAULT_SETTINGS } from "@/lib/default-settings"
import { getClient, getCollection, getDb } from "@/lib/mongodb"
import { SEED_HOUSES } from "./rooms-seed-data"

type Fields = Record<string, unknown>

export type PrivateSeedData = {
  settings?: { legalRepresentativeId?: string; bankAccountNumber?: string }
  guardians?: Record<string, { guardianIdIssuePlace?: string; guardianCity?: string; guardianEmail?: string }>
  guardianIdCorrections?: Record<string, { from: string; to: string }>
}

/** Settings saved with the old default text move to the new default. Anything typed by an admin stays. */
const OLD_SETTINGS_DEFAULTS: Fields = {
  legalRepresentativeName: "Andres Jose Sebastian Rincon Gonzalez",
  legalRepresentativeAddress: "Dg 67 N 1a - 74 Apto 406 Torre B2",
}

const isBlank = (value: unknown) => value === undefined || value === null || value === ""

/** The wanted fields that the document does not have yet. */
function blankFields(doc: Fields, wanted: Fields) {
  return Object.fromEntries(Object.entries(wanted).filter(([key, value]) => isBlank(doc[key]) && !isBlank(value)))
}

export async function seedRooms(options: {
  apply: boolean
  privateData?: PrivateSeedData
  log?: (line: string) => void
}) {
  const { apply, privateData = {}, log = console.log } = options
  let changes = 0
  let warnings = 0
  const warn = (message: string) => {
    warnings += 1
    log(`WARNING  ${message}`)
  }

  const houses = await getCollection("houses")
  const rooms = await getCollection("rooms")
  const contracts = await getCollection("contracts")
  const tenants = await getCollection("tenants")
  const settings = await getCollection<SettingsDoc>("settings")

  /** Logs field names, and the value only of switches, because text can be personal data. */
  const fill = async (name: string, label: string, _id: ObjectId, fields: Fields) => {
    const names = Object.entries(fields).map(([key, value]) => (typeof value === "boolean" ? `${key}=${value}` : key))
    if (names.length === 0) {
      log(`ok       ${label}`)
      return
    }
    changes += 1
    log(`update   ${label}: ${names.join(", ")}`)
    if (apply) await (await getCollection(name)).updateOne({ _id }, { $set: { ...fields, updatedAt: new Date() } })
  }

  // Every house and contract is found before anything is written.
  const allHouses = await houses.find({}).toArray()
  const plan = SEED_HOUSES.map((seed) => {
    const found = allHouses.filter((house) => seed.nameMatch.test(String(house.name ?? "")))
    if (found.length !== 1) {
      throw new Error(`Expected one house matching ${seed.nameMatch}, found ${found.length}. Nothing was changed.`)
    }
    return { seed, house: found[0] }
  })

  if (apply) await rooms.createIndex({ houseId: 1, number: 1 }, { unique: true })

  const savedSettings = ((await settings.findOne({ _id: SETTINGS_ID })) ?? {}) as Fields
  const { adminEmails: _admins, notificationEmails: _notifications, ...settingsText } = DEFAULT_SETTINGS
  const settingsChanges = blankFields(savedSettings, { ...settingsText, ...privateData.settings })
  for (const [key, oldDefault] of Object.entries(OLD_SETTINGS_DEFAULTS)) {
    const current = savedSettings[key]
    const wanted = settingsText[key as keyof typeof settingsText]
    if (current === oldDefault) settingsChanges[key] = wanted
    else if (!isBlank(current) && current !== wanted) warn(`settings: ${key} was edited by hand, left as it is`)
  }
  if (Object.keys(settingsChanges).length > 0) {
    changes += 1
    log(`update   settings: ${Object.keys(settingsChanges).join(", ")}`)
    if (apply) {
      await settings.updateOne({ _id: SETTINGS_ID }, { $set: { ...settingsChanges, updatedAt: new Date() } }, { upsert: true })
    }
  } else {
    log("ok       settings")
  }
  for (const key of ["legalRepresentativeId", "bankAccountNumber"]) {
    if (isBlank(savedSettings[key]) && isBlank(settingsChanges[key])) {
      warn(`settings: ${key} is blank. Fill it in Configuraciones before generating contracts`)
    }
  }

  for (const { seed, house } of plan) {
    // A house saved from Casas already has both switches as false, so these are set even when they are not blank.
    const { prohibitCigaretteInClause15, guarantorUsesTenantName } = seed.fields
    const switches = Object.entries({ prohibitCigaretteInClause15, guarantorUsesTenantName })
    await fill("houses", `house ${house.name}`, house._id, {
      ...blankFields(house, seed.fields),
      ...Object.fromEntries(switches.filter(([key, value]) => house[key] !== value)),
    })

    for (const { contractId, ...roomFields } of seed.rooms) {
      const houseId = house._id.toString()
      const label = `${house.name} room ${roomFields.number}`
      const key = { houseId, number: roomFields.number }
      let room = await rooms.findOne(key)
      if (room) {
        log(`ok       ${label}`)
      } else {
        changes += 1
        log(`create   ${label}`)
        if (apply) {
          await rooms.updateOne(
            key,
            { $setOnInsert: { ...roomFields, houseId, active: true, createdAt: new Date() } },
            { upsert: true }
          )
          room = await rooms.findOne(key)
        }
      }

      const contract = await contracts.findOne({ _id: new ObjectId(contractId) })
      if (!contract) {
        warn(`${label}: contract ${contractId} not found`)
        continue
      }
      await fill(
        "contracts",
        `${label} contract ${contractId}`,
        contract._id,
        blankFields(contract, {
          houseId,
          houseName: house.name,
          roomId: room?._id.toString() ?? "(new room)",
          roomNumber: roomFields.number,
        })
      )
      if (contract.monthlyPrice !== roomFields.defaultMonthlyPrice) {
        warn(`${label}: the contract price in the app is not the seed price. The contract was not changed`)
      }

      const tenant = ObjectId.isValid(contract.tenantId)
        ? await tenants.findOne({ _id: new ObjectId(String(contract.tenantId)) })
        : null
      if (!tenant) {
        warn(`${label}: tenant of contract ${contractId} not found`)
        continue
      }
      const guardian = blankFields(tenant, privateData.guardians?.[contractId] ?? {})
      await fill("tenants", `${label} tenant ${tenant._id}`, tenant._id, guardian)
      for (const field of ["guardianIdIssuePlace", "guardianCity"]) {
        if (isBlank(tenant[field]) && isBlank(guardian[field])) warn(`${label}: tenant ${field} is still blank`)
      }

      const correction = privateData.guardianIdCorrections?.[contractId]
      if (correction && tenant.guardianIdNumber === correction.from) {
        changes += 1
        log(`correct  ${label} tenant ${tenant._id}: guardianIdNumber ${correction.from} -> ${correction.to}`)
        if (apply) {
          await tenants.updateOne(
            { _id: tenant._id, guardianIdNumber: correction.from },
            { $set: { guardianIdNumber: correction.to } }
          )
        }
      } else if (correction && tenant.guardianIdNumber !== correction.to) {
        warn(`${label}: the guardian ID in the app is neither the wrong nor the corrected one. It was not changed`)
      }
    }
  }

  log(`${apply ? "APPLIED" : "DRY RUN, nothing was written"}: ${changes} changes, ${warnings} warnings`)
  return { changes, warnings }
}

/** Only --apply writes. */
export function shouldApply(args: string[]) {
  const apply = args.includes("--apply")
  if (apply && args.includes("--dry-run")) throw new Error("Use only one of --dry-run or --apply")
  return apply
}

async function main() {
  const args = process.argv.slice(2)
  const apply = shouldApply(args)
  const fileIndex = args.indexOf("--private-data")
  const privateData = fileIndex >= 0 ? JSON.parse(readFileSync(args[fileIndex + 1], "utf8")) : undefined

  const client = await getClient()
  try {
    console.log(`Database host: ${client.options.hosts.join(", ") || client.options.srvHost}`)
    for (const { name, options } of await (await getDb()).listCollections({}, { nameOnly: false }).toArray()) {
      if (options?.validator?.$jsonSchema?.additionalProperties === false) {
        console.log(`WARNING  collection ${name} rejects unknown fields. Add the new ones to its validator first`)
      }
    }
    await seedRooms({ apply, privateData })
  } finally {
    await client.close()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
