"use client"

import { useState } from "react"
import useSWR from "swr"
import { useI18n } from "@/lib/i18n-context"
import { api } from "@/lib/api-client"
import { findFieldErrors } from "@/lib/field-errors"
import { houseSchema } from "@/lib/schemas/house"
import type { House, HouseInput } from "@/lib/types"
import { DataTable } from "@/components/data-table"
import { PageHeader } from "@/components/page-header"
import { Modal } from "@/components/modal"
import { FormField, inputClass } from "@/components/form-field"
import { Save, X } from "lucide-react"
import { toast } from "sonner"

const EMPTY_HOUSE: HouseInput = {
  name: "",
  address: "",
  neighborhood: "",
  city: "",
  servicesText: "",
  commonInventoryText: "",
  commonInventoryItem2Text: "",
  prohibitCigaretteInClause15: false,
  guarantorUsesTenantName: false,
}

export function HousesPage() {
  const { t } = useI18n()
  const { data: houses = [], mutate } = useSWR<House[]>("houses", api.getHouses)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingHouse, setEditingHouse] = useState<House | null>(null)
  const [housePendingDelete, setHousePendingDelete] = useState<House | null>(null)
  const [formData, setFormData] = useState<HouseInput>(EMPTY_HOUSE)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const columns = [
    { key: "name", label: t("houses.name") },
    { key: "address", label: t("houses.address") },
  ]

  const openCreate = () => {
    setEditingHouse(null)
    setFormData(EMPTY_HOUSE)
    setErrors({})
    setIsModalOpen(true)
  }

  const openEdit = (house: House) => {
    const { id: _id, ...fields } = house
    setEditingHouse(house)
    setFormData(fields)
    setErrors({})
    setIsModalOpen(true)
  }

  const updateForm = (changes: Partial<HouseInput>) => {
    setFormData({ ...formData, ...changes })
    setErrors({})
  }

  const handleSave = async () => {
    const found = Object.entries(findFieldErrors(houseSchema, formData))
    setErrors(Object.fromEntries(found.map(([field, code]) => [field, t(`generate.error.${code}`)])))
    if (found.length > 0) {
      toast.error(t("generate.checkFields"))
      return
    }

    setSaving(true)
    try {
      const successMessage = editingHouse ? t("houses.updatedSuccess") : t("houses.createdSuccess")
      if (editingHouse) {
        await api.updateHouse(editingHouse.id, formData)
      } else {
        await api.createHouse(formData)
      }
      await mutate()
      setIsModalOpen(false)
      toast.success(successMessage)
    } catch (err) {
      console.error("Save error:", err)
      toast.error(t("houses.saveError"))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = (house: House) => {
    setHousePendingDelete(house)
  }

  const confirmDelete = async () => {
    if (!housePendingDelete || deleting) return

    setDeleting(true)

    try {
      await api.deleteHouse(housePendingDelete.id)
      await mutate()
      toast.success(t("houses.deletedSuccess"))
      setHousePendingDelete(null)
    } catch (err) {
      console.error("Delete error:", err)
      toast.error(t("houses.deleteError"))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("houses.title")}
        filterLabel={t("houses.filter")}
        onFilter={() => {}}
        createLabel={t("houses.create")}
        onCreate={openCreate}
      />

      <div className="rounded-xl border border-border bg-card">
        <DataTable
          columns={columns}
          data={houses}
          onEdit={(house) => openEdit(house)}
          onDelete={handleDelete}
        />
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingHouse ? t("houses.editTitle") : t("houses.createTitle")}
        size="lg"
      >
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            handleSave()
          }}
          className="flex flex-col gap-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(["name", "address", "neighborhood", "city"] as const).map((key) => (
              <FormField
                key={key}
                id={`house-${key}`}
                label={t(`houses.${key}`)}
                required={key === "name" || key === "address"}
                error={errors[key]}
              >
                <input
                  id={`house-${key}`}
                  type="text"
                  value={formData[key]}
                  onChange={(e) => updateForm({ [key]: e.target.value })}
                  className={inputClass}
                />
              </FormField>
            ))}
          </div>

          <hr className="border-border" />
          <h3 className="text-sm font-bold text-card-foreground">{t("houses.contractText")}</h3>
          <FormField id="house-services" label={t("houses.servicesText")}>
            <input
              id="house-services"
              type="text"
              value={formData.servicesText}
              onChange={(e) => updateForm({ servicesText: e.target.value })}
              className={inputClass}
            />
          </FormField>
          <FormField id="house-inventory" label={t("houses.commonInventoryText")} hint={t("houses.commonInventoryHint")}>
            <textarea
              id="house-inventory"
              rows={8}
              value={formData.commonInventoryText}
              onChange={(e) => updateForm({ commonInventoryText: e.target.value })}
              className={inputClass}
            />
          </FormField>
          <FormField id="house-inventory-2" label={t("houses.commonInventoryItem2Text")}>
            <textarea
              id="house-inventory-2"
              rows={3}
              value={formData.commonInventoryItem2Text}
              onChange={(e) => updateForm({ commonInventoryItem2Text: e.target.value })}
              className={inputClass}
            />
          </FormField>
          {(["prohibitCigaretteInClause15", "guarantorUsesTenantName"] as const).map((key) => (
            <label key={key} className="flex items-center gap-2 text-sm text-card-foreground">
              <input
                type="checkbox"
                checked={formData[key]}
                onChange={(e) => updateForm({ [key]: e.target.checked })}
                className="h-4 w-4 shrink-0 accent-primary"
              />
              {t(`houses.${key}`)}
            </label>
          ))}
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
        isOpen={!!housePendingDelete}
        onClose={() => setHousePendingDelete(null)}
        title={t("general.confirm")}
        size="sm"
      >
        <div className="flex flex-col gap-5">
          <p className="text-sm text-card-foreground">{t("houses.deleteConfirm")}</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setHousePendingDelete(null)}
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
