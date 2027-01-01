import { MONTH_LABELS } from "@/lib/report-format"

const UP_TO_29 = [
  "cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve",
  "diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve",
  "veinte", "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete",
  "veintiocho", "veintinueve",
]
const TENS = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"]
const HUNDREDS = [
  "", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos",
  "seiscientos", "setecientos", "ochocientos", "novecientos",
]

function belowThousand(n: number): string {
  if (n < 30) return UP_TO_29[n]
  if (n < 100) {
    const unit = n % 10
    return unit ? `${TENS[Math.floor(n / 10)]} y ${UP_TO_29[unit]}` : TENS[n / 10]
  }
  if (n === 100) return "cien"
  const rest = n % 100
  return rest ? `${HUNDREDS[Math.floor(n / 100)]} ${belowThousand(rest)}` : HUNDREDS[n / 100]
}

/** "uno" is shortened before a noun: "veintiún mil", "treinta y un pesos". */
function beforeNoun(words: string) {
  return words.replace(/veintiuno$/, "veintiún").replace(/uno$/, "un")
}

export function numberToSpanishWords(value: number): string {
  const n = Math.floor(Math.max(0, value))
  if (n === 0) return "cero"

  const millions = Math.floor(n / 1_000_000)
  const thousands = Math.floor((n % 1_000_000) / 1000)
  const rest = n % 1000

  const parts: string[] = []
  if (millions === 1) parts.push("un millón")
  else if (millions > 1) parts.push(`${beforeNoun(numberToSpanishWords(millions))} millones`)
  if (thousands === 1) parts.push("mil")
  else if (thousands > 1) parts.push(`${beforeNoun(belowThousand(thousands))} mil`)
  if (rest > 0) parts.push(belowThousand(rest))
  return parts.join(" ")
}

/** "cuatrocientos treinta mil pesos", "un millón de pesos", "un peso". */
export function pesosInWords(value: number) {
  const n = Math.floor(Math.max(0, value))
  if (n === 1) return "un peso"
  const link = n > 0 && n % 1_000_000 === 0 ? " de" : ""
  return `${beforeNoun(numberToSpanishWords(n))}${link} pesos`
}

/** 430000 is "$430.000". */
export function formatPesos(value: number) {
  return `$${String(Math.round(value)).replace(/\B(?=(\d{3})+$)/g, ".")}`
}

/** "2026-09-01" is "01 de septiembre de 2026". */
export function formatLegalDate(date: string) {
  const [year, month, day] = date.split("-")
  return `${day} de ${MONTH_LABELS[Number(month)].toLowerCase()} de ${year}`
}
