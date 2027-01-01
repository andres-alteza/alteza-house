"use client"

import { useState } from "react"
import { FileText, X } from "lucide-react"
import { toast } from "sonner"
import { FormField, inputClass } from "@/components/form-field"
import { EMPTY_TENANT, TenantFormFields } from "@/components/tenant-form-fields"
import { api } from "@/lib/api-client"
import { addDays, currentRoomContract, suggestContractEndDate, suggestDurationLabel } from "@/lib/contract-helpers"
import { useI18n } from "@/lib/i18n-context"
import type { Contract, GenerateContractError, Room, Tenant } from "@/lib/types"

const NEW_TENANT = "new"

interface SingleContractFormProps {
  roomId?: string
  rooms: Room[]
  tenants: Tenant[]
  contracts: Contract[]
  onTenantCreated: () => Promise<unknown>
  onGenerated: (contracts: Contract[]) => Promise<void>
  onCancel: () => void
}

export function SingleContractForm({
  roomId,
  rooms,
  tenants,
  contracts,
  onTenantCreated,
  onGenerated,
  onCancel,
}: SingleContractFormProps) {
  const { t } = useI18n()

  const roomDefaults = (id: string) => {
    const room = rooms.find((item) => item.id === id)
    const contract = currentRoomContract(contracts, id)
    const startDate = contract ? addDays(contract.endDate, 1) : ""
    const endDate = suggestContractEndDate(startDate)
    return {
      roomId: id,
      monthlyPrice: String(room?.defaultMonthlyPrice ?? contract?.monthlyPrice ?? ""),
      startDate,
      endDate,
      durationLabel: suggestDurationLabel(startDate, endDate),
      signingDate: startDate,
      endCurrentContract: false,
    }
  }
  const tenantDefaults = (id: string) => {
    const tenant = tenants.find((item) => item.id === id)
    return {
      tenantId: id,
      guardianIdIssuePlace: tenant?.guardianIdIssuePlace ?? "",
      guardianCity: tenant?.guardianCity ?? "",
      guardianEmail: tenant?.guardianEmail ?? "",
    }
  }

  const [form, setForm] = useState(() => ({
    ...roomDefaults(roomId ?? ""),
    ...tenantDefaults((roomId && currentRoomContract(contracts, roomId)?.tenantId) || ""),
  }))
  const [houseId, setHouseId] = useState(rooms.find((room) => room.id === roomId)?.houseId ?? "")
  const [newTenant, setNewTenant] = useState(EMPTY_TENANT)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const isNewTenant = form.tenantId === NEW_TENANT
  const houses = new Map(rooms.map((room) => [room.houseId, room.houseName]))
  const room = rooms.find((item) => item.id === form.roomId)
  const overlapping = contracts.filter(
    (contract) =>
      contract.roomId === form.roomId &&
      contract.status !== "finished" &&
      contract.startDate <= form.endDate &&
      contract.endDate >= form.startDate
  )
  const canEndEarly = overlapping.find(
    (contract) => contract.status === "approved" && contract.startDate < form.startDate
  )

  const update = (changes: Partial<typeof form>) => {
    setForm({ ...form, ...changes })
    setErrors({})
  }

  const findErrors = () => {
    const found: Record<string, string> = {}
    const { guardianEmail: _email, endCurrentContract, ...required } = form
    const { guardianEmail: _newEmail, houseId: _house, ...requiredTenant } = newTenant
    if (isNewTenant) Object.assign(required, requiredTenant)
    for (const [field, value] of Object.entries(required)) {
      if (!value.trim()) found[field] = t("generate.error.required")
    }
    const blocking = overlapping.filter((contract) => !(endCurrentContract && contract === canEndEarly))
    if (blocking.length > 0) found.startDate = t("generate.error.roomOverlap")
    return found
  }

  const handleSubmit = async () => {
    const found = findErrors()
    setErrors(found)
    if (Object.keys(found).length > 0 || !room) {
      toast.error(t("generate.checkFields"))
      return
    }

    setSaving(true)
    try {
      let contractForm = form
      if (isNewTenant) {
        const created = await api.createTenant({ ...newTenant, houseId: room.houseId, houseName: room.houseName })
        // From here on a retry uses the tenant that now exists instead of creating it again.
        contractForm = {
          ...form,
          tenantId: created.id,
          guardianIdIssuePlace: newTenant.guardianIdIssuePlace,
          guardianCity: newTenant.guardianCity,
          guardianEmail: newTenant.guardianEmail,
        }
        await onTenantCreated()
        setForm(contractForm)
      }
      await onGenerated(
        await api.generateContracts([
          {
            ...contractForm,
            monthlyPrice: Number(contractForm.monthlyPrice),
            endCurrentContract: Boolean(canEndEarly) && contractForm.endCurrentContract,
          },
        ])
      )
    } catch (error) {
      const { errors: fieldErrors = [], code } = error as { errors?: GenerateContractError[]; code?: string }
      const next = Object.fromEntries(fieldErrors.map((item) => [item.field, t(`generate.error.${item.code}`)]))
      if (code === "duplicate_email") next.email = t("tenants.duplicateEmail")
      if (code === "duplicate_id") next.tenantIdNumber = t("tenants.duplicateId")
      setErrors(next)
      toast.error(t(Object.keys(next).length > 0 ? "generate.checkFields" : "generate.failed"))
    } finally {
      setSaving(false)
    }
  }

  const fieldProps = (field: keyof typeof form, label: string) => ({
    id: `single-${field}`,
    label,
    error: errors[field],
    required: true,
  })
  const inputProps = (field: Exclude<keyof typeof form, "endCurrentContract">) => ({
    id: `single-${field}`,
    value: form[field],
    className: inputClass,
  })

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void handleSubmit()
      }}
      className="flex flex-col gap-4"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField id="single-house" label={t("rooms.house")} required>
          <select
            id="single-house"
            value={houseId}
            onChange={(e) => {
              setHouseId(e.target.value)
              update(roomDefaults(""))
            }}
            className={inputClass}
          >
            <option value="">--</option>
            {[...houses].map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField {...fieldProps("roomId", t("rooms.room"))}>
          <select
            {...inputProps("roomId")}
            onChange={(e) => update(roomDefaults(e.target.value))}
            disabled={!houseId}
          >
            <option value="">--</option>
            {rooms
              .filter((item) => item.houseId === houseId && (item.active || item.id === form.roomId))
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {t("rooms.short")} {item.number}
                </option>
              ))}
          </select>
        </FormField>
      </div>

      {room && (
        <details className="rounded-lg border border-border bg-muted/30 px-4 py-2.5 text-sm">
          <summary className="cursor-pointer font-medium text-card-foreground">{t("generate.roomText")}</summary>
          <p className="mt-2 text-muted-foreground">{room.description}</p>
          {room.kitchenText && <p className="mt-2 text-muted-foreground">{room.kitchenText}</p>}
        </details>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField {...fieldProps("tenantId", t("contracts.tenant"))}>
          <select {...inputProps("tenantId")} onChange={(e) => update(tenantDefaults(e.target.value))}>
            <option value="">--</option>
            <option value={NEW_TENANT}>{t("generate.createTenant")}</option>
            {tenants.map((tenant) => (
              <option key={tenant.id} value={tenant.id}>
                {tenant.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField {...fieldProps("monthlyPrice", t("contracts.monthlyPrice"))}>
          <input
            {...inputProps("monthlyPrice")}
            type="number"
            onChange={(e) => update({ monthlyPrice: e.target.value })}
          />
        </FormField>
        <FormField {...fieldProps("startDate", t("contracts.startDate"))}>
          <input
            {...inputProps("startDate")}
            type="date"
            onChange={(e) => {
              const startDate = e.target.value
              const endDate = suggestContractEndDate(startDate)
              const durationLabel = suggestDurationLabel(startDate, endDate)
              update({ startDate, endDate, durationLabel, signingDate: startDate })
            }}
          />
        </FormField>
        <FormField {...fieldProps("endDate", t("contracts.endDate"))}>
          <input
            {...inputProps("endDate")}
            type="date"
            onChange={(e) =>
              update({ endDate: e.target.value, durationLabel: suggestDurationLabel(form.startDate, e.target.value) })
            }
          />
        </FormField>
        {canEndEarly && (
          <label className="col-span-full flex items-start gap-2 text-sm text-card-foreground">
            <input
              type="checkbox"
              checked={form.endCurrentContract}
              onChange={(e) => update({ endCurrentContract: e.target.checked })}
              className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
            />
            <span>
              {t("generate.endCurrent")
                .replace("{tenant}", canEndEarly.tenantName)
                .replace("{end}", canEndEarly.endDate)
                .replace("{newEnd}", addDays(form.startDate, -1))}
            </span>
          </label>
        )}
        <FormField {...fieldProps("durationLabel", t("generate.duration"))}>
          <input
            {...inputProps("durationLabel")}
            type="text"
            onChange={(e) => update({ durationLabel: e.target.value })}
          />
        </FormField>
        <FormField {...fieldProps("signingDate", t("generate.signingDate"))}>
          <input
            {...inputProps("signingDate")}
            type="date"
            onChange={(e) => update({ signingDate: e.target.value })}
          />
        </FormField>
        {form.tenantId && !isNewTenant && (
          <>
            <FormField {...fieldProps("guardianIdIssuePlace", t("tenants.guardianIdIssuePlace"))}>
              <input
                {...inputProps("guardianIdIssuePlace")}
                type="text"
                onChange={(e) => update({ guardianIdIssuePlace: e.target.value })}
              />
            </FormField>
            <FormField {...fieldProps("guardianCity", t("tenants.guardianCity"))}>
              <input
                {...inputProps("guardianCity")}
                type="text"
                onChange={(e) => update({ guardianCity: e.target.value })}
              />
            </FormField>
            <FormField
              {...fieldProps("guardianEmail", t("tenants.guardianEmail"))}
              required={false}
              hint={t("tenants.guardianEmailHint")}
            >
              <input
                {...inputProps("guardianEmail")}
                type="email"
                onChange={(e) => update({ guardianEmail: e.target.value })}
              />
            </FormField>
          </>
        )}
      </div>

      {isNewTenant && (
        <>
          <hr className="border-border" />
          <h3 className="text-sm font-bold text-card-foreground">{t("generate.newTenantInfo")}</h3>
          <TenantFormFields
            values={newTenant}
            onChange={(values) => {
              setNewTenant(values)
              setErrors({})
            }}
            errors={errors}
            requireContractFields
          />
        </>
      )}

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-card-foreground transition-colors hover:bg-muted sm:w-auto"
        >
          <X className="h-4 w-4" />
          {t("general.cancel")}
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50 sm:w-auto"
        >
          <FileText className="h-4 w-4" />
          {saving ? t("general.loading") : t("generate.one")}
        </button>
      </div>
    </form>
  )
}
