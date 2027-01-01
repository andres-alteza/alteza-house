"use client"

import { useState } from "react"
import { FileText, X } from "lucide-react"
import { toast } from "sonner"
import { FormField, inputClass } from "@/components/form-field"
import { api } from "@/lib/api-client"
import { addDays, currentRoomContract, suggestContractEndDate, suggestDurationLabel } from "@/lib/contract-helpers"
import { useI18n } from "@/lib/i18n-context"
import type { Contract, GenerateContractError, Room, Tenant } from "@/lib/types"

type Dates = { startDate: string; endDate: string; durationLabel: string; signingDate: string }

type Row = Dates & {
  room: Room
  tenant: Tenant
  /** The room's latest contract still has to be signed and approved. */
  isPending: boolean
  selected: boolean
  monthlyPrice: string
  guardianIdIssuePlace: string
  guardianCity: string
  guardianEmail: string
  errors: Partial<Record<GenerateContractError["field"], string>>
}

function datesFrom(startDate: string, endDate = suggestContractEndDate(startDate)): Dates {
  return { startDate, endDate, durationLabel: suggestDurationLabel(startDate, endDate), signingDate: startDate }
}

function buildRows(rooms: Room[], tenants: Tenant[], contracts: Contract[]): Row[] {
  return rooms.flatMap((room) => {
    const contract = room.active ? currentRoomContract(contracts, room.id) : undefined
    const tenant = tenants.find((item) => item.id === contract?.tenantId)
    if (!contract || !tenant) return []
    return {
      room,
      tenant,
      isPending: contract.status !== "approved",
      selected: contract.status === "approved",
      monthlyPrice: String(room.defaultMonthlyPrice ?? contract.monthlyPrice),
      ...datesFrom(addDays(contract.endDate, 1)),
      guardianIdIssuePlace: "",
      guardianCity: "",
      guardianEmail: "",
      errors: {},
    }
  })
}

const isMissingGuardianData = (tenant: Tenant) => !tenant.guardianIdIssuePlace || !tenant.guardianCity

const ROW_GRID = "lg:grid-cols-[7rem_minmax(0,1fr)_8rem_9.5rem_9.5rem_6.5rem]"

interface RenewRoomsFormProps {
  rooms: Room[]
  tenants: Tenant[]
  contracts: Contract[]
  onGenerated: (contracts: Contract[]) => Promise<void>
  onCancel: () => void
}

export function RenewRoomsForm({ rooms, tenants, contracts, onGenerated, onCancel }: RenewRoomsFormProps) {
  const { t } = useI18n()
  const [rows, setRows] = useState(() => buildRows(rooms, tenants, contracts))
  const [shared, setShared] = useState(() => datesFrom(rows[0]?.startDate ?? ""))
  const [houseId, setHouseId] = useState("")
  const [saving, setSaving] = useState(false)

  const visibleRows = rows.filter((row) => !houseId || row.room.houseId === houseId)
  const selectedRows = visibleRows.filter((row) => row.selected)
  const houses = new Map(rows.map((row) => [row.room.houseId, row.room.houseName]))

  const updateVisible = (changes: Partial<Row>) =>
    setRows(rows.map((row) => (visibleRows.includes(row) ? { ...row, ...changes } : row)))
  const updateRow = (target: Row, changes: Partial<Row>) =>
    setRows(rows.map((row) => (row === target ? { ...row, ...changes, errors: {} } : row)))

  const handleSubmit = async () => {
    setSaving(true)
    try {
      const created = await api.generateContracts(
        selectedRows.map((row) => ({
          roomId: row.room.id,
          tenantId: row.tenant.id,
          startDate: row.startDate,
          endDate: row.endDate,
          monthlyPrice: Number(row.monthlyPrice),
          durationLabel: row.durationLabel,
          signingDate: row.signingDate,
          guardianIdIssuePlace: row.guardianIdIssuePlace || undefined,
          guardianCity: row.guardianCity || undefined,
          guardianEmail: row.guardianEmail || undefined,
        }))
      )
      await onGenerated(created)
    } catch (error) {
      const rowErrors = (error as { errors?: GenerateContractError[] }).errors ?? []
      setRows(
        rows.map((row) => {
          const index = selectedRows.indexOf(row)
          const own = rowErrors.filter((item) => item.index === index)
          return { ...row, errors: Object.fromEntries(own.map((item) => [item.field, t(`generate.error.${item.code}`)])) }
        })
      )
      toast.error(t(rowErrors.length > 0 ? "generate.checkFields" : "generate.failed"))
    } finally {
      setSaving(false)
    }
  }

  if (rows.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">{t("generate.noRooms")}</p>
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void handleSubmit()
      }}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-4 rounded-lg border border-border bg-muted/30 p-3">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_0.8fr_1fr]">
          <FormField id="renewHouse" label={t("rooms.house")}>
            <select id="renewHouse" value={houseId} onChange={(e) => setHouseId(e.target.value)} className={inputClass}>
              <option value="">{t("rooms.allHouses")}</option>
              {[...houses].map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="renewStart" label={t("contracts.startDate")}>
            <input
              id="renewStart"
              type="date"
              value={shared.startDate}
              onChange={(e) => setShared(datesFrom(e.target.value))}
              className={inputClass}
            />
          </FormField>
          <FormField id="renewEnd" label={t("contracts.endDate")}>
            <input
              id="renewEnd"
              type="date"
              value={shared.endDate}
              onChange={(e) =>
                setShared({
                  ...shared,
                  endDate: e.target.value,
                  durationLabel: suggestDurationLabel(shared.startDate, e.target.value),
                })
              }
              className={inputClass}
            />
          </FormField>
          <FormField id="renewDuration" label={t("generate.duration")}>
            <input
              id="renewDuration"
              type="text"
              value={shared.durationLabel}
              onChange={(e) => setShared({ ...shared, durationLabel: e.target.value })}
              className={inputClass}
            />
          </FormField>
          <FormField id="renewSigning" label={t("generate.signingDate")}>
            <input
              id="renewSigning"
              type="date"
              value={shared.signingDate}
              onChange={(e) => setShared({ ...shared, signingDate: e.target.value })}
              className={inputClass}
            />
          </FormField>
        </div>
        <div className="flex sm:justify-end">
          <button
            type="button"
            onClick={() => updateVisible({ ...shared, errors: {} })}
            className="inline-flex w-full items-center justify-center rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-card-foreground transition-colors hover:bg-muted sm:w-auto"
          >
            {t("generate.applyDates")}
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-border">
        <div className="flex items-start gap-3 border-b border-border px-3 py-2.5 text-xs font-medium text-muted-foreground">
          <input
            id="renewAll"
            type="checkbox"
            checked={selectedRows.length === visibleRows.length}
            onChange={(e) => updateVisible({ selected: e.target.checked })}
            className="h-4 w-4 shrink-0 accent-primary"
          />
          <label htmlFor="renewAll" className="lg:hidden">
            {t("generate.selectAll")}
          </label>
          <div className={`hidden flex-1 gap-3 lg:grid ${ROW_GRID}`}>
            <label htmlFor="renewAll">{t("rooms.room")}</label>
            <span>{t("generate.tenantAndGuardian")}</span>
            <span>{t("contracts.monthlyPrice")}</span>
            <span>{t("contracts.startDate")}</span>
            <span>{t("contracts.endDate")}</span>
            <span>{t("contracts.status")}</span>
          </div>
        </div>

        {visibleRows.map((row) => {
          const { room, tenant, errors } = row
          const id = `renew-${room.id}`
          const missingGuardian = isMissingGuardianData(tenant)
          const isReady =
            !missingGuardian || Boolean((tenant.guardianIdIssuePlace || row.guardianIdIssuePlace) && (tenant.guardianCity || row.guardianCity))
          const status = row.isPending
            ? { label: t("generate.pending"), className: "bg-muted text-muted-foreground" }
            : isReady
              ? { label: t("generate.ready"), className: "bg-success/10 text-success" }
              : { label: t("generate.missingData"), className: "bg-warning/10 text-warning" }
          const rowError = errors.roomId ?? errors.tenantId ?? (errors.startDate || errors.endDate ? "" : errors.durationLabel ?? errors.signingDate)

          return (
            <div key={room.id} className="flex items-start gap-3 border-b border-border/50 px-3 py-3 last:border-b-0">
              <input
                id={id}
                type="checkbox"
                checked={row.selected}
                onChange={(e) => updateRow(row, { selected: e.target.checked })}
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary lg:mt-3"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <div className={`grid grid-cols-2 items-start gap-3 ${ROW_GRID}`}>
                  <label htmlFor={id} className="min-w-0 text-sm lg:pt-0.5">
                    <span className="block font-medium text-card-foreground">
                      {t("rooms.short")} {room.number}
                    </span>
                    <span className="block text-xs text-muted-foreground">{room.houseName}</span>
                  </label>
                  <div className="order-1 col-span-2 min-w-0 text-sm lg:order-none lg:col-span-1 lg:pt-0.5">
                    <p className="text-card-foreground">{tenant.name}</p>
                    <p className="text-xs text-muted-foreground">{tenant.parentName}</p>
                  </div>
                  <div className="order-2 col-span-2 lg:order-none lg:col-span-1">
                    <RowInput
                      id={`${id}-price`}
                      type="number"
                      label={t("contracts.monthlyPrice")}
                      value={row.monthlyPrice}
                      error={errors.monthlyPrice}
                      onChange={(monthlyPrice) => updateRow(row, { monthlyPrice })}
                    />
                  </div>
                  <div className="order-3 col-span-2 sm:col-span-1 lg:order-none">
                    <RowInput
                      id={`${id}-start`}
                      type="date"
                      label={t("contracts.startDate")}
                      value={row.startDate}
                      error={errors.startDate}
                      onChange={(startDate) => updateRow(row, datesFrom(startDate))}
                    />
                  </div>
                  <div className="order-4 col-span-2 sm:col-span-1 lg:order-none">
                    <RowInput
                      id={`${id}-end`}
                      type="date"
                      label={t("contracts.endDate")}
                      value={row.endDate}
                      error={errors.endDate}
                      onChange={(endDate) =>
                        updateRow(row, { endDate, durationLabel: suggestDurationLabel(row.startDate, endDate) })
                      }
                    />
                  </div>
                  <div className="justify-self-end lg:justify-self-start lg:pt-2">
                    <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${status.className}`}>
                      {status.label}
                    </span>
                  </div>
                </div>
                {row.selected && missingGuardian && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {!tenant.guardianIdIssuePlace && (
                      <FormField id={`${id}-place`} label={t("tenants.guardianIdIssuePlace")} required error={errors.guardianIdIssuePlace}>
                        <input
                          id={`${id}-place`}
                          type="text"
                          value={row.guardianIdIssuePlace}
                          onChange={(e) => updateRow(row, { guardianIdIssuePlace: e.target.value })}
                          className={inputClass}
                        />
                      </FormField>
                    )}
                    {!tenant.guardianCity && (
                      <FormField id={`${id}-city`} label={t("tenants.guardianCity")} required error={errors.guardianCity}>
                        <input
                          id={`${id}-city`}
                          type="text"
                          value={row.guardianCity}
                          onChange={(e) => updateRow(row, { guardianCity: e.target.value })}
                          className={inputClass}
                        />
                      </FormField>
                    )}
                    {!tenant.guardianEmail && (
                      <FormField id={`${id}-email`} label={t("tenants.guardianEmail")} error={errors.guardianEmail}>
                        <input
                          id={`${id}-email`}
                          type="email"
                          value={row.guardianEmail}
                          placeholder={tenant.email}
                          onChange={(e) => updateRow(row, { guardianEmail: e.target.value })}
                          className={inputClass}
                        />
                      </FormField>
                    )}
                  </div>
                )}
                {rowError && <p className="text-xs text-destructive">{rowError}</p>}
              </div>
            </div>
          )
        })}
      </div>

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
          disabled={saving || selectedRows.length === 0}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50 sm:w-auto"
        >
          <FileText className="h-4 w-4" />
          {saving ? t("general.loading") : `${t("generate.title")} (${selectedRows.length})`}
        </button>
      </div>
    </form>
  )
}

interface RowInputProps {
  id: string
  type: "number" | "date"
  label: string
  value: string
  error?: string
  onChange: (value: string) => void
}

/** The label is only shown on small screens; on wide ones the list has column titles. */
function RowInput({ id, type, label, value, error, onChange }: RowInputProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground lg:sr-only">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClass} lg:px-2.5 lg:py-2`}
      />
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}
