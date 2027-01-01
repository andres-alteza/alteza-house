"use client"

import { useState } from "react"
import useSWR from "swr"
import { FileText, Save, X } from "lucide-react"
import { toast } from "sonner"
import { DataTable } from "@/components/data-table"
import { FormField, inputClass } from "@/components/form-field"
import { GenerateContractsModal } from "@/components/generate-contracts-modal"
import { Modal } from "@/components/modal"
import { PageHeader } from "@/components/page-header"
import { api } from "@/lib/api-client"
import { currentRoomContract } from "@/lib/contract-helpers"
import { findFieldErrors } from "@/lib/field-errors"
import { useI18n } from "@/lib/i18n-context"
import { roomSchema } from "@/lib/schemas/room"
import type { Contract, House, Room } from "@/lib/types"

const EMPTY_ROOM = { houseId: "", number: "", defaultMonthlyPrice: "", description: "", kitchenText: "", active: true }

export function RoomsPage() {
  const { t } = useI18n()
  const { data: rooms = [], mutate } = useSWR<Room[]>("rooms", api.getRooms)
  const { data: houses = [] } = useSWR<House[]>("houses", api.getHouses)
  const { data: contracts = [] } = useSWR<Contract[]>("contracts", api.getContracts)
  const [filterHouse, setFilterHouse] = useState("")
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingRoom, setEditingRoom] = useState<Room | null>(null)
  const [formData, setFormData] = useState(EMPTY_ROOM)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [roomPendingDelete, setRoomPendingDelete] = useState<Room | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [generatingRoomId, setGeneratingRoomId] = useState("")

  const rows = rooms
    .filter((room) => !filterHouse || room.houseId === filterHouse)
    .map((room) => ({ ...room, tenantName: currentRoomContract(contracts, room.id)?.tenantName ?? "" }))

  const columns = [
    { key: "houseName", label: t("rooms.house") },
    {
      key: "number",
      label: t("rooms.room"),
      render: (room: Room) => (
        <span className="inline-flex items-center gap-2 whitespace-nowrap">
          {t("rooms.short")} {room.number}
          {!room.active && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
              {t("rooms.inactive")}
            </span>
          )}
        </span>
      ),
    },
    {
      key: "tenantName",
      label: t("rooms.currentTenant"),
      render: (room: (typeof rows)[number]) =>
        room.tenantName || <span className="text-muted-foreground">{t("rooms.noTenant")}</span>,
    },
    {
      key: "defaultMonthlyPrice",
      label: t("rooms.defaultMonthlyPrice"),
      render: (room: Room) => (room.defaultMonthlyPrice ? `$${room.defaultMonthlyPrice.toLocaleString()}` : "-"),
    },
  ]

  const openForm = (room: Room | null) => {
    setEditingRoom(room)
    setFormData(
      room
        ? {
            houseId: room.houseId,
            number: String(room.number),
            defaultMonthlyPrice: String(room.defaultMonthlyPrice ?? ""),
            description: room.description,
            kitchenText: room.kitchenText,
            active: room.active,
          }
        : { ...EMPTY_ROOM, houseId: filterHouse || houses[0]?.id || "" }
    )
    setErrors({})
    setIsModalOpen(true)
  }

  const updateForm = (changes: Partial<typeof formData>) => {
    setFormData({ ...formData, ...changes })
    setErrors({})
  }

  const handleSave = async () => {
    const defaultMonthlyPrice = formData.defaultMonthlyPrice ? Number(formData.defaultMonthlyPrice) : null
    const found = Object.entries(findFieldErrors(roomSchema, { ...formData, defaultMonthlyPrice }))
    setErrors(Object.fromEntries(found.map(([field, code]) => [field, t(`generate.error.${code}`)])))
    if (found.length > 0) {
      toast.error(t("generate.checkFields"))
      return
    }

    setSaving(true)
    try {
      const payload = { ...formData, number: Number(formData.number), defaultMonthlyPrice }
      if (editingRoom) await api.updateRoom(editingRoom.id, payload)
      else await api.createRoom(payload)
      await mutate()
      setIsModalOpen(false)
      toast.success(t("rooms.savedSuccess"))
    } catch (error) {
      if ((error as { status?: number }).status === 409) {
        setErrors({ number: t("rooms.duplicateNumber") })
      } else {
        console.error("Save error:", error)
        toast.error(t("rooms.saveError"))
      }
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!roomPendingDelete) return
    setDeleting(true)
    try {
      await api.deleteRoom(roomPendingDelete.id)
      await mutate()
      toast.success(t("rooms.deletedSuccess"))
      setRoomPendingDelete(null)
    } catch (error) {
      const hasContracts = (error as { status?: number }).status === 409
      toast.error(t(hasContracts ? "rooms.hasContracts" : "rooms.deleteError"))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("rooms.title")} createLabel={t("rooms.create")} onCreate={() => openForm(null)}>
        <select
          value={filterHouse}
          onChange={(e) => setFilterHouse(e.target.value)}
          aria-label={t("rooms.house")}
          className="w-full rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none sm:w-auto"
        >
          <option value="">{t("rooms.allHouses")}</option>
          {houses.map((house) => (
            <option key={house.id} value={house.id}>
              {house.name}
            </option>
          ))}
        </select>
      </PageHeader>

      <div className="rounded-xl border border-border bg-card">
        <DataTable
          columns={columns}
          data={rows}
          onEdit={openForm}
          onDelete={setRoomPendingDelete}
          actions={(room) => (
            <button
              type="button"
              onClick={() => setGeneratingRoomId(room.id)}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-card-foreground transition-colors hover:bg-muted"
            >
              <FileText className="h-4 w-4" />
              {t("generate.one")}
            </button>
          )}
        />
      </div>

      {generatingRoomId && (
        <GenerateContractsModal roomId={generatingRoomId} onClose={() => setGeneratingRoomId("")} />
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingRoom ? t("rooms.editTitle") : t("rooms.create")}
        size="lg"
      >
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            void handleSave()
          }}
          className="flex flex-col gap-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField id="roomHouse" label={t("rooms.house")} required error={errors.houseId}>
              <select
                id="roomHouse"
                value={formData.houseId}
                onChange={(e) => updateForm({ houseId: e.target.value })}
                className={inputClass}
              >
                <option value="">--</option>
                {houses.map((house) => (
                  <option key={house.id} value={house.id}>
                    {house.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="roomNumber" label={t("rooms.number")} required error={errors.number}>
              <input
                id="roomNumber"
                type="number"
                min={1}
                value={formData.number}
                onChange={(e) => updateForm({ number: e.target.value })}
                className={inputClass}
              />
            </FormField>
            <FormField id="roomPrice" label={t("rooms.defaultMonthlyPrice")} error={errors.defaultMonthlyPrice}>
              <input
                id="roomPrice"
                type="number"
                min={1}
                value={formData.defaultMonthlyPrice}
                onChange={(e) => updateForm({ defaultMonthlyPrice: e.target.value })}
                className={inputClass}
              />
            </FormField>
          </div>
          <FormField
            id="roomDescription"
            label={t("rooms.description")}
            required
            hint={t("rooms.descriptionHint")}
            error={errors.description}
          >
            <textarea
              id="roomDescription"
              rows={9}
              value={formData.description}
              onChange={(e) => updateForm({ description: e.target.value })}
              className={inputClass}
            />
          </FormField>
          <FormField id="roomKitchen" label={t("rooms.kitchenText")} hint={t("rooms.kitchenHint")}>
            <textarea
              id="roomKitchen"
              rows={4}
              value={formData.kitchenText}
              onChange={(e) => updateForm({ kitchenText: e.target.value })}
              className={inputClass}
            />
          </FormField>
          <label className="flex items-center gap-2 text-sm text-card-foreground">
            <input
              type="checkbox"
              checked={formData.active}
              onChange={(e) => updateForm({ active: e.target.checked })}
              className="h-4 w-4 shrink-0 accent-primary"
            />
            {t("rooms.active")}
          </label>
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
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

      <Modal
        isOpen={!!roomPendingDelete}
        onClose={() => setRoomPendingDelete(null)}
        title={t("general.confirm")}
        size="sm"
      >
        <div className="flex flex-col gap-5">
          <p className="text-sm text-card-foreground">{t("rooms.deleteConfirm")}</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setRoomPendingDelete(null)}
              disabled={deleting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-card-foreground transition-colors hover:bg-muted sm:w-auto"
            >
              {t("general.cancel")}
            </button>
            <button
              type="button"
              onClick={() => void confirmDelete()}
              disabled={deleting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground transition-colors hover:bg-destructive/90 disabled:opacity-50 sm:w-auto"
            >
              {deleting ? t("general.loading") : t("general.delete")}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
