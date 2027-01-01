"use client"

import { useState } from "react"
import useSWR from "swr"
import { Save, X } from "lucide-react"
import { toast } from "sonner"
import { FormField, inputClass } from "@/components/form-field"
import { Modal } from "@/components/modal"
import { api } from "@/lib/api-client"
import { suggestContractEndDate } from "@/lib/contract-helpers"
import { useI18n } from "@/lib/i18n-context"
import { isPdfFile, messageForContractFileError, readContractPdfForUpload } from "@/lib/read-contract-file"
import type { Room, Tenant } from "@/lib/types"

interface CreateContractModalProps {
  tenants: Tenant[]
  onClose: () => void
  onCreated: () => Promise<unknown>
}

/** Registers a contract by hand, with an optional PDF made outside the app. */
export function CreateContractModal({ tenants, onClose, onCreated }: CreateContractModalProps) {
  const { t } = useI18n()
  const { data: rooms = [] } = useSWR<Room[]>("rooms", api.getRooms)
  const [form, setForm] = useState({
    tenantId: tenants[0]?.id || "",
    roomId: "",
    startDate: "",
    endDate: "",
    monthlyPrice: "",
  })
  const [draftFile, setDraftFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const fail = (message: string) => {
    setError(message)
    toast.error(message)
  }

  const handleSave = async () => {
    if (draftFile && !isPdfFile(draftFile)) {
      fail(t("contracts.invalidPdfError"))
      return
    }

    setSaving(true)
    setError("")
    try {
      let preparedDraft: Awaited<ReturnType<typeof readContractPdfForUpload>> | null = null
      if (draftFile) {
        try {
          preparedDraft = await readContractPdfForUpload(draftFile)
        } catch (readError) {
          fail(messageForContractFileError(readError, t))
          return
        }
      }

      const createdContract = await api.createContract({
        tenantId: form.tenantId,
        tenantName: tenants.find((tenant) => tenant.id === form.tenantId)?.name || "",
        roomId: form.roomId || undefined,
        startDate: form.startDate,
        endDate: form.endDate,
        monthlyPrice: Number(form.monthlyPrice),
      })

      if (preparedDraft) {
        try {
          const presign = await api.presignContractUpload({
            contractId: createdContract.id,
            filename: preparedDraft.filename,
            contentType: preparedDraft.contentType,
            size: preparedDraft.size,
            kind: "draft",
          })
          const uploadResponse = await fetch(presign.uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": presign.contentType },
            body: preparedDraft.body,
          })
          if (!uploadResponse.ok) {
            throw new Error(`Upload failed with status ${uploadResponse.status}`)
          }
          await api.updateContract(createdContract.id, { pdfUrl: presign.objectKey })
        } catch (uploadError) {
          console.error("Create contract draft upload error:", uploadError)
          toast.error(t("contracts.createUploadPartialError"))
        }
      }

      await onCreated()
      onClose()
      toast.success(t("contracts.createdSuccess"))
    } catch (err) {
      console.error("Save error:", err)
      const overlaps = (err as { status?: number }).status === 409
      fail(t(overlaps ? "contracts.overlapError" : "contracts.createError"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal isOpen onClose={onClose} title={t("contracts.create")} size="lg">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void handleSave()
        }}
        className="flex flex-col gap-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField id="contractTenant" label={t("contracts.tenant")} required>
            <select
              id="contractTenant"
              value={form.tenantId}
              onChange={(e) => setForm({ ...form, tenantId: e.target.value })}
              required
              className={inputClass}
            >
              <option value="">--</option>
              {tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.name}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="contractRoom" label={t("contracts.room")}>
            <select
              id="contractRoom"
              value={form.roomId}
              onChange={(e) => setForm({ ...form, roomId: e.target.value })}
              className={inputClass}
            >
              <option value="">--</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.houseName} · {t("rooms.short")} {room.number}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="contractStart" label={t("contracts.startDate")} required>
            <input
              id="contractStart"
              type="date"
              value={form.startDate}
              onChange={(e) =>
                setForm({ ...form, startDate: e.target.value, endDate: suggestContractEndDate(e.target.value) })
              }
              required
              className={inputClass}
            />
          </FormField>
          <FormField id="contractEnd" label={t("contracts.endDate")} required>
            <input
              id="contractEnd"
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              required
              className={inputClass}
            />
          </FormField>
          <FormField id="contractPrice" label={t("contracts.monthlyPrice")} required>
            <input
              id="contractPrice"
              type="number"
              value={form.monthlyPrice}
              onChange={(e) => setForm({ ...form, monthlyPrice: e.target.value })}
              required
              className={inputClass}
            />
          </FormField>
          <FormField id="contractDraftFile" label={t("contracts.uploadDraft")}>
            <input
              id="contractDraftFile"
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => setDraftFile(e.target.files?.[0] ?? null)}
              className={inputClass}
            />
          </FormField>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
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
            <Save className="h-4 w-4" />
            {saving ? t("general.loading") : t("general.save")}
          </button>
        </div>
      </form>
    </Modal>
  )
}
