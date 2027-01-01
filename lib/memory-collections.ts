import { ObjectId } from "mongodb"

export type MemoryDoc = Record<string, any> & { _id: unknown }
type Query = Record<string, any>
type Update = { $set?: Query; $setOnInsert?: Query }

const OPERATORS: Record<string, (value: any, expected: any) => boolean> = {
  $in: (value, expected) => expected.includes(value),
  $ne: (value, expected) => String(value) !== String(expected),
  $lte: (value, expected) => value <= expected,
  $gte: (value, expected) => value >= expected,
  $lt: (value, expected) => value < expected,
}

function matchesValue(value: unknown, expected: any) {
  if (expected instanceof RegExp) return expected.test(String(value ?? ""))
  if (expected && typeof expected === "object" && !(expected instanceof ObjectId)) {
    return Object.entries(expected).every(([operator, operand]) => {
      if (!OPERATORS[operator]) throw new Error(`Operator ${operator} is not supported by the test database`)
      return OPERATORS[operator](value, operand)
    })
  }
  return String(value) === String(expected)
}

/** The part of MongoDB the route and seed tests need, over plain arrays. */
export function memoryCollections(data: Record<string, MemoryDoc[]>) {
  return async (name: string) => {
    const docs = (data[name] ??= [])
    const filter = (query: Query) =>
      docs.filter((doc) => Object.entries(query).every(([key, expected]) => matchesValue(doc[key], expected)))

    const updateOne = async (query: Query, update: Update, options: { upsert?: boolean } = {}) => {
      let doc = filter(query)[0]
      if (!doc && options.upsert) {
        doc = { _id: new ObjectId(), ...query, ...update.$setOnInsert } as MemoryDoc
        docs.push(doc)
      }
      if (doc) Object.assign(doc, update.$set)
      return doc ?? null
    }

    return {
      findOne: async (query: Query) => filter(query)[0] ?? null,
      find: (query: Query) => {
        const cursor = { sort: () => cursor, toArray: async () => filter(query) }
        return cursor
      },
      insertOne: async (doc: Query) => {
        const _id = doc._id ?? new ObjectId()
        docs.push({ ...doc, _id })
        return { insertedId: _id }
      },
      insertMany: async (items: MemoryDoc[]) => void docs.push(...items),
      updateOne,
      findOneAndUpdate: updateOne,
      deleteOne: async (query: Query) => {
        const doc = filter(query)[0]
        if (doc) docs.splice(docs.indexOf(doc), 1)
        return { deletedCount: doc ? 1 : 0 }
      },
      createIndex: async () => "index",
    } as never
  }
}
