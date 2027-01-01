"use client"

import { useState } from "react"
import useSWR from "swr"
import { useI18n } from "@/lib/i18n-context"
import { api } from "@/lib/api-client"
import type { Tenant, House } from "@/lib/types"
import { DataTable } from "@/components/data-table"
import { PageHeader } from "@/components/page-header"
import { Modal } from "@/components/modal"
import { EMPTY_TENANT, TenantFormFields, type TenantFormValues } from "@/components/tenant-form-fields"
import { Pencil, Save, X } from "lucide-react"
import { toast } from "sonner"

export function TenantsPage() {
  const { t } = useI18n()
  const { data: tenants = [], mutate } = useSWR<Tenant[]>("tenants", api.getTenants)
  const { data: houses = [] } = useSWR<House[]>("houses", api.getHouses)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null)
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null)
  const [tenantPendingDelete, setTenantPendingDelete] = useState<Tenant | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const [formData, setFormData] = useState<TenantFormValues>(EMPTY_TENANT)

  const columns = [
    { key: "name", label: t("tenants.name") },
    { key: "email", label: t("tenants.email") },
    { key: "phone", label: t("tenants.phone") },
    { key: "houseName", label: t("tenants.house") },
  ]

  const openCreate = () => {
    setEditingTenant(null)
    setFormData({ ...EMPTY_TENANT, houseId: houses[0]?.id || "" })
    setIsModalOpen(true)
  }

  const openEdit = (tenant: Tenant) => {
    setEditingTenant(tenant)
    setFormData({
      name: tenant.name,
      email: tenant.email,
      phone: tenant.phone,
      tenantTypeId: tenant.tenantTypeId,
      tenantIdNumber: tenant.tenantIdNumber,
      houseId: tenant.houseId,
      parentName: tenant.parentName,
      parentAddress: tenant.parentAddress,
      parentPhone: tenant.parentPhone,
      guardianTypeId: tenant.guardianTypeId,
      guardianIdNumber: tenant.guardianIdNumber,
      guardianIdIssuePlace: tenant.guardianIdIssuePlace ?? "",
      guardianCity: tenant.guardianCity ?? "",
      guardianEmail: tenant.guardianEmail ?? "",
    })
    setIsModalOpen(true)
  }

  const openDetail = (tenant: Tenant) => {
    setSelectedTenant(tenant)
    setIsDetailOpen(true)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const house = houses.find((h) => h.id === formData.houseId)
      const payload = { ...formData, parentId: "", houseName: house?.name || "" }
      let successMessage = ""

      if (editingTenant) {
        await api.updateTenant(editingTenant.id, payload)
        successMessage = t("tenants.updatedSuccess")
      } else {
        const createdTenant = await api.createTenant(payload)
        successMessage = t("tenants.createdSuccess")
        if (createdTenant.auth?.firebaseUserCreated) {
          if (createdTenant.auth.passwordResetEmailSent) {
            successMessage = `${t("tenants.resetEmailSentPrefix")} ${createdTenant.email}.`
          } else {
            successMessage = t("tenants.resetEmailNotConfirmed")
          }
        }
      }
      await mutate()
      setIsModalOpen(false)
      toast.success(successMessage)
    } catch (err) {
      console.error("Save error:", err)
      const message = err instanceof Error && err.message ? err.message : t("tenants.saveError")
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = (tenant: Tenant) => {
    setTenantPendingDelete(tenant)
  }

  const confirmDelete = async () => {
    if (!tenantPendingDelete || deleting) return

    setDeleting(true)

    try {
      await api.deleteTenant(tenantPendingDelete.id)
      await mutate()
      toast.success(t("tenants.deletedSuccess"))
      setTenantPendingDelete(null)
    } catch (err) {
      console.error("Delete error:", err)
      toast.error(t("tenants.deleteError"))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("tenants.title")}
        filterLabel={t("tenants.filter")}
        onFilter={() => {}}
        createLabel={t("tenants.create")}
        onCreate={openCreate}
      />

      <div className="rounded-xl border border-border bg-card">
        <DataTable
          columns={columns}
          data={tenants}
          onView={openDetail}
          onDelete={handleDelete}
        />
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingTenant ? t("tenants.editTitle") : t("tenants.createTitle")}
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleSave()
          }}
          className="flex flex-col gap-4"
        >
          <TenantFormFields values={formData} onChange={setFormData} houses={houses} />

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

      {/* Detail Modal */}
      <Modal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title={selectedTenant?.name || ""}
        size="lg"
      >
        {selectedTenant && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InfoField label={t("tenants.name")} value={selectedTenant.name} />
              <InfoField label={t("tenants.email")} value={selectedTenant.email} />
              <InfoField label={t("tenants.phone")} value={selectedTenant.phone} />
              <InfoField label={t("tenants.tenantTypeId")} value={selectedTenant.tenantTypeId} />
              <InfoField label={t("tenants.tenantIdNumber")} value={selectedTenant.tenantIdNumber} />
              <InfoField label={t("tenants.house")} value={selectedTenant.houseName} />
              <div className="col-span-full border-t border-border pt-4">
                <h3 className="mb-3 text-sm font-bold text-card-foreground">{t("tenants.guardianInfo")}</h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <InfoField label={t("tenants.parentName")} value={selectedTenant.parentName} />
                  {selectedTenant.parentId ? (
                    <InfoField label={t("tenants.parentId")} value={selectedTenant.parentId} />
                  ) : null}
                  <InfoField label={t("tenants.parentAddress")} value={selectedTenant.parentAddress} />
                  <InfoField label={t("tenants.parentPhone")} value={selectedTenant.parentPhone} />
                  <InfoField label={t("tenants.guardianTypeId")} value={selectedTenant.guardianTypeId} />
                  <InfoField label={t("tenants.guardianIdNumber")} value={selectedTenant.guardianIdNumber} />
                  <InfoField label={t("tenants.guardianIdIssuePlace")} value={selectedTenant.guardianIdIssuePlace ?? ""} />
                  <InfoField label={t("tenants.guardianCity")} value={selectedTenant.guardianCity ?? ""} />
                  <InfoField label={t("tenants.guardianEmail")} value={selectedTenant.guardianEmail ?? ""} />
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-border pt-4">
              <button
                type="button"
                onClick={() => {
                  setIsDetailOpen(false)
                  openEdit(selectedTenant)
                }}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <Pencil className="h-4 w-4" />
                {t("general.edit")}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={!!tenantPendingDelete}
        onClose={() => setTenantPendingDelete(null)}
        title={t("general.confirm")}
        size="sm"
      >
        <div className="flex flex-col gap-5">
          <p className="text-sm text-card-foreground">{t("tenants.deleteConfirm")}</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setTenantPendingDelete(null)}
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

function InfoField({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <span className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm text-card-foreground">
        {value || "-"}
      </span>
    </div>
  )
}
