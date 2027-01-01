"use client"

import { FormField, inputClass } from "@/components/form-field"
import { useI18n } from "@/lib/i18n-context"
import { ID_TYPE_OPTIONS } from "@/lib/id-types"
import type { CreateTenantInput, House } from "@/lib/types"

export type TenantFormValues = Required<Omit<CreateTenantInput, "houseName" | "parentId">>
type TenantField = keyof TenantFormValues

export const EMPTY_TENANT: TenantFormValues = {
  name: "",
  email: "",
  phone: "",
  tenantTypeId: "",
  tenantIdNumber: "",
  houseId: "",
  parentName: "",
  parentAddress: "",
  parentPhone: "",
  guardianTypeId: "",
  guardianIdNumber: "",
  guardianIdIssuePlace: "",
  guardianCity: "",
  guardianEmail: "",
}

const TENANT_FIELDS: TenantField[] = ["name", "email", "phone", "houseId", "tenantTypeId", "tenantIdNumber"]
const GUARDIAN_FIELDS: TenantField[] = [
  "parentName",
  "parentPhone",
  "guardianTypeId",
  "guardianIdNumber",
  "guardianIdIssuePlace",
  "guardianEmail",
  "parentAddress",
  "guardianCity",
]
const CONTRACT_FIELDS = new Set<TenantField>(["guardianIdIssuePlace", "guardianCity"])

interface TenantFormFieldsProps {
  values: TenantFormValues
  onChange: (values: TenantFormValues) => void
  /** Leave out when the house is already known, for example from the chosen room. */
  houses?: House[]
  errors?: Partial<Record<TenantField, string>>
  /** Marks as required the guardian data that only contracts need. */
  requireContractFields?: boolean
}

export function TenantFormFields({ values, onChange, houses, errors = {}, requireContractFields }: TenantFormFieldsProps) {
  const { t } = useI18n()

  const renderField = (field: TenantField) => {
    const id = `tenant-${field}`
    const required = field !== "guardianEmail" && (requireContractFields || !CONTRACT_FIELDS.has(field))
    const props = {
      id,
      value: values[field],
      onChange: (event: { target: { value: string } }) => onChange({ ...values, [field]: event.target.value }),
      required,
      className: inputClass,
    }
    const options =
      field === "houseId"
        ? houses?.map((house) => ({ value: house.id, label: house.name }))
        : field === "tenantTypeId" || field === "guardianTypeId"
          ? ID_TYPE_OPTIONS
          : undefined

    return (
      <FormField
        key={field}
        id={id}
        label={t(field === "houseId" ? "tenants.house" : `tenants.${field}`)}
        required={required}
        error={errors[field]}
        hint={field === "guardianEmail" ? t("tenants.guardianEmailHint") : undefined}
      >
        {options ? (
          <select {...props}>
            <option value="">--</option>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ) : (
          <input type={field === "email" || field === "guardianEmail" ? "email" : "text"} {...props} />
        )}
      </FormField>
    )
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {TENANT_FIELDS.filter((field) => houses || field !== "houseId").map(renderField)}
      </div>
      <hr className="border-border" />
      <h3 className="text-sm font-bold text-card-foreground">{t("tenants.guardianInfo")}</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{GUARDIAN_FIELDS.map(renderField)}</div>
    </>
  )
}
