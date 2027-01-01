import {
  CONTRACT_MAX_BYTES,
  PDF_CONTENT_TYPE,
  isAllowedContractContentType,
  sniffContractMagicBytes,
} from "@/lib/contract-pdf-constraints"
import { UNREADABLE_FILE_CODE } from "@/lib/read-proof-file"

const PDF_FILE_EXTENSION = ".pdf"

export function isPdfFile(file: File) {
  return file.type.toLowerCase() === PDF_CONTENT_TYPE || file.name.toLowerCase().endsWith(PDF_FILE_EXTENSION)
}

function contractFileIssueMessage(code: string, t: (key: string) => string) {
  if (code === "empty_contract") return t("contracts.emptyFileError")
  if (code === "too_large") return t("contracts.fileTooLargeError")
  if (code === UNREADABLE_FILE_CODE) return t("contracts.unreadableFileError")
  if (code === "invalid_contract_type") return t("contracts.invalidPdfError")
  return t("contracts.uploadError")
}

export function messageForContractFileError(error: unknown, t: (key: string) => string) {
  const record = error as { code?: string } | null
  if (record?.code) return contractFileIssueMessage(record.code, t)
  return t("contracts.uploadError")
}

function throwContractFileError(code: string, message: string): never {
  const error = new Error(message) as Error & { code: string }
  error.code = code
  throw error
}

export async function readContractPdfForUpload(file: File) {
  let bytes: ArrayBuffer
  try {
    bytes = await file.arrayBuffer()
  } catch {
    throwContractFileError(UNREADABLE_FILE_CODE, "unreadable-file")
  }

  if (!Number.isFinite(bytes.byteLength) || bytes.byteLength <= 0) {
    throwContractFileError("empty_contract", "empty-contract")
  }
  if (bytes.byteLength > CONTRACT_MAX_BYTES) {
    throwContractFileError("too_large", "too-large-contract")
  }

  const claimedType = file.type || PDF_CONTENT_TYPE
  if (!isAllowedContractContentType(claimedType) && !file.name.toLowerCase().endsWith(PDF_FILE_EXTENSION)) {
    throwContractFileError("invalid_contract_type", "invalid-contract")
  }

  const magic = sniffContractMagicBytes(new Uint8Array(bytes.slice(0, 8)))
  if (magic !== "pdf") {
    throwContractFileError("invalid_contract_type", "invalid-contract")
  }

  return {
    contentType: PDF_CONTENT_TYPE,
    size: bytes.byteLength,
    body: new Blob([bytes], { type: PDF_CONTENT_TYPE }),
    filename: file.name,
  }
}
