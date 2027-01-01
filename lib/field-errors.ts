import type { z } from "zod"

export type FieldErrors = Record<string, "required" | "invalid">

/** The fields that the API would reject, found with the same schema, so a form can mark each one. */
export function findFieldErrors(schema: z.ZodTypeAny, values: object): FieldErrors {
  const entries = new Map(Object.entries(values))
  const issues = schema.safeParse(values).error?.issues ?? []
  return Object.fromEntries(
    issues.map(({ path: [field] }) => [field, String(entries.get(String(field)) ?? "").trim() ? "invalid" : "required"])
  )
}
