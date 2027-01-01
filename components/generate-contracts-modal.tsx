"use client"

import { useState } from "react"
import useSWR from "swr"
import { Download, RefreshCw, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { Modal } from "@/components/modal"
import { RenewRoomsForm } from "@/components/renew-rooms-form"
import { SingleContractForm } from "@/components/single-contract-form"
import { api } from "@/lib/api-client"
import { useI18n } from "@/lib/i18n-context"
import type { Contract, Room, Tenant } from "@/lib/types"

interface GenerateContractsModalProps {
  /** Opens straight on this room's contract, with its current tenant already chosen. */
  roomId?: string
  onClose: () => void
}

export function GenerateContractsModal({ roomId, onClose }: GenerateContractsModalProps) {
  const { t } = useI18n()
  const { data: rooms } = useSWR<Room[]>("rooms", api.getRooms)
  const { data: tenants, mutate: mutateTenants } = useSWR<Tenant[]>("tenants", api.getTenants)
  const { data: contracts, mutate: mutateContracts } = useSWR<Contract[]>("contracts", api.getContracts)
  const [mode, setMode] = useState<"choose" | "renew" | "single">(roomId ? "single" : "choose")
  const [generated, setGenerated] = useState<Contract[]>([])

  const handleGenerated = async (created: Contract[]) => {
    setGenerated(created)
    toast.success(t("generate.success"))
    await Promise.all([mutateContracts(), mutateTenants()])
  }

  const downloadPdf = async (contract: Contract) => {
    try {
      const { url } = await api.getContractPdfUrl(contract.id)
      window.open(url, "_blank", "noopener,noreferrer")
    } catch (error) {
      console.error("Open contract file error:", error)
      toast.error(t("contracts.openError"))
    }
  }

  const renderContent = () => {
    if (!rooms || !tenants || !contracts) {
      return <p className="py-8 text-center text-sm text-muted-foreground">{t("general.loading")}</p>
    }

    if (generated.length > 0) {
      return (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">{t("generate.doneHint")}</p>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {generated.map((contract) => (
              <li key={contract.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 text-sm">
                  <p className="font-medium text-card-foreground">
                    {contract.houseName} · {t("rooms.short")} {contract.roomNumber}
                  </p>
                  <p className="truncate text-muted-foreground">{contract.tenantName}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void downloadPdf(contract)}
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-card-foreground transition-colors hover:bg-muted"
                >
                  <Download className="h-4 w-4" />
                  {t("generate.downloadPdf")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )
    }

    if (mode === "renew") {
      return (
        <RenewRoomsForm
          rooms={rooms}
          tenants={tenants}
          contracts={contracts}
          onGenerated={handleGenerated}
          onCancel={onClose}
        />
      )
    }

    if (mode === "single") {
      return (
        <SingleContractForm
          roomId={roomId}
          rooms={rooms}
          tenants={tenants}
          contracts={contracts}
          onTenantCreated={mutateTenants}
          onGenerated={handleGenerated}
          onCancel={onClose}
        />
      )
    }

    const choices = [
      { mode: "renew", icon: RefreshCw, title: t("generate.sameTenant"), hint: t("generate.sameTenantHint") },
      { mode: "single", icon: UserPlus, title: t("generate.newTenant"), hint: t("generate.newTenantHint") },
    ] as const
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {choices.map((choice) => (
          <button
            key={choice.mode}
            type="button"
            onClick={() => setMode(choice.mode)}
            className="flex flex-col gap-2 rounded-xl border border-border bg-card p-5 text-left transition-colors hover:border-primary hover:bg-primary/5"
          >
            <choice.icon className="h-5 w-5 text-primary" />
            <span className="text-sm font-bold text-card-foreground">{choice.title}</span>
            <span className="text-sm text-muted-foreground">{choice.hint}</span>
          </button>
        ))}
      </div>
    )
  }

  const title =
    generated.length > 0
      ? t("generate.doneTitle")
      : mode === "renew"
        ? t("generate.sameTenant")
        : mode === "single"
          ? t("generate.one")
          : t("generate.title")

  return (
    <Modal
      key={title}
      isOpen
      onClose={onClose}
      title={title}
      size={mode === "renew" && generated.length === 0 ? "xl" : "lg"}
    >
      {renderContent()}
    </Modal>
  )
}
