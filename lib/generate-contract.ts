import { PutObjectCommand } from "@aws-sdk/client-s3"
import { PDF_CONTENT_TYPE } from "@/lib/contract-pdf-constraints"
import { renderContractPdf } from "@/lib/contract-pdf"
import { KITCHEN_PLACEHOLDER, type ContractPdfData } from "@/lib/contract-template"
import { buildContractObjectKey, getS3Bucket, getS3Client } from "@/lib/s3"
import type { GenerateContractError } from "@/lib/types"

/** Everything the contract text needs that is still blank, each on the form field where it can be fixed or explained. */
export function findMissingContractData({ settings, house, room, tenant }: ContractPdfData) {
  const errors: Omit<GenerateContractError, "index">[] = []
  if (!settings.legalRepresentativeId || !settings.bankAccountNumber) {
    errors.push({ field: "roomId", code: "settingsIncomplete" })
  } else if (!house.neighborhood || !house.city || !house.servicesText || !house.commonInventoryText) {
    errors.push({ field: "roomId", code: "houseIncomplete" })
  } else if (!room.description || (house.commonInventoryText.includes(KITCHEN_PLACEHOLDER) && !room.kitchenText)) {
    errors.push({ field: "roomId", code: "roomIncomplete" })
  }
  if (
    !tenant.parentName ||
    !tenant.guardianTypeId ||
    !tenant.guardianIdNumber ||
    !tenant.parentAddress ||
    !tenant.parentPhone
  ) {
    errors.push({ field: "tenantId", code: "guardianIncomplete" })
  }
  if (!tenant.guardianIdIssuePlace) errors.push({ field: "guardianIdIssuePlace", code: "required" })
  if (!tenant.guardianCity) errors.push({ field: "guardianCity", code: "required" })
  return errors
}

/** Renders the contract and stores it where an uploaded draft would be. Returns the object key. */
export async function uploadContractPdf(contractId: string, data: ContractPdfData) {
  const objectKey = buildContractObjectKey(data.tenant.id, contractId, "draft")
  await getS3Client().send(
    new PutObjectCommand({
      Bucket: getS3Bucket(),
      Key: objectKey,
      Body: await renderContractPdf(data),
      ContentType: PDF_CONTENT_TYPE,
    })
  )
  return objectKey
}
