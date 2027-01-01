import assert from "node:assert/strict"
import { mkdirSync, writeFileSync } from "node:fs"
import path from "node:path"
import { test } from "node:test"
import { inflateSync } from "node:zlib"
import { PDFArray, PDFDocument, PDFName, PDFRawStream, StandardFonts } from "pdf-lib"
import { contractFixtures } from "./contract-fixtures"
import { formatLegalIdNumber } from "./id-types"
import { renderContractPdf } from "./contract-pdf"
import { buildContractBlocks } from "./contract-template"
import { createPdfTextSanitizer } from "./report-format"
import { formatLegalDate, formatPesos } from "./spanish-number-words"

/** Reads back the text drawn on each page, and how many images the page uses. */
async function readPdf(bytes: Uint8Array) {
  const pdf = await PDFDocument.load(bytes)
  return pdf.getPages().map((page) => {
    const contents = page.node.Contents()
    const streams = contents instanceof PDFArray ? contents.asArray().map((ref) => pdf.context.lookup(ref)) : [contents]
    const code = streams
      .map((stream) => inflateSync((stream as PDFRawStream).getContents()).toString("latin1"))
      .join("\n")
    const text = [...code.matchAll(/<([0-9A-F]+)> Tj/g)]
      .map((match) => new TextDecoder("windows-1252").decode(Buffer.from(match[1], "hex")))
      .join(" ")
    const images = page.node.Resources()?.lookup(PDFName.of("XObject"))
    return { text, imageCount: images ? [...code.matchAll(/ Do\b/g)].length : 0 }
  })
}

const PRICE_WORDS: Record<number, string> = {
  355000: "Trescientos cincuenta y cinco mil",
  365000: "Trescientos sesenta y cinco mil",
  370000: "Trescientos setenta mil",
  385000: "Trescientos ochenta y cinco mil",
  390000: "Trescientos noventa mil",
  395000: "Trescientos noventa y cinco mil",
  415000: "Cuatrocientos quince mil",
  430000: "Cuatrocientos treinta mil",
  570000: "Quinientos setenta mil",
  580000: "Quinientos ochenta mil",
  600000: "Seiscientos mil",
}

const CLAUSES = [
  "PRIMERA. OBJETO",
  "SEGUNDA. IDENTIFICACIÓN DEL INMUEBLE",
  "TERCERA. PRECIO Y FORMA DE PAGO",
  "CUARTA. DESTINACIÓN DEL INMUEBLE",
  "QUINTA. SERVICIOS PÚBLICOS",
  "SEXTA. VIGENCIA",
  "SÉPTIMA. OBLIGACIONES DEL ARRENDATARIO",
  "OCTAVA. OBLIGACIONES DEL ARRENDADOR",
  "NOVENA. RECIBO Y ESTADO",
  "DÉCIMA. REPARACIONES Y MEJORAS",
  "DÉCIMA PRIMERA. SUBARRIENDO Y CESIÓN",
  "DÉCIMA SEGUNDA. EXENCIÓN DE RESPONSABILIDAD",
  "DÉCIMA TERCERA. ABANDONO DEL INMUEBLE",
  "DÉCIMA CUARTA. CAUSALES DE TERMINACIÓN POR PARTE DEL ARRENDADOR",
  "DÉCIMA QUINTA. TERMINACIÓN POR PARTE DEL ARRENDATARIO",
  "DÉCIMA SEXTA. TERMINACIÓN POR MUTUO ACUERDO",
  "DÉCIMA SÉPTIMA. SUSPENSIÓN DEL CONTRATO",
]

const fixtures = contractFixtures()

test("there is one fixture for each of the 12 rooms", () => assert.equal(fixtures.length, 12))

for (const data of fixtures) {
  const { house, room, tenant, terms } = data

  test(`contract PDF: ${house.name} room ${room.number}`, async () => {
    const bytes = await renderContractPdf(data)
    assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), "%PDF-")

    const outDir = process.env.CONTRACT_PDF_OUT_DIR
    if (outDir) {
      mkdirSync(outDir, { recursive: true })
      const name = `${house.name.replaceAll(" ", "-").toLowerCase()}-hab-${room.number}.pdf`
      writeFileSync(path.join(outDir, name), bytes)
    }

    const pages = await readPdf(bytes)
    const text = pages
      .map((page) => page.text)
      .join(" ")
      .replace(/Página \d+ de \d+/g, "")
      .replace(/\s+/g, " ")
    const includes = (value: string) =>
      assert.ok(text.includes(value.replace(/\s+/g, " ").trim()), `"${value.slice(0, 80)}" is not in the PDF`)

    assert.ok(!text.includes("{{") && !text.includes("}}"), "a placeholder was left")
    assert.ok(!text.includes("?"), "a character could not be printed")
    assert.ok(!/undefined|null|NaN/.test(text), "a value is missing")

    includes(`HABITACIÓN N°${room.number}`)
    includes(`${PRICE_WORDS[terms.monthlyPrice]} pesos moneda corriente (${formatPesos(terms.monthlyPrice)})`)
    includes(`${terms.durationLabel} contados a partir del ${formatLegalDate(terms.startDate)}`)
    includes(`terminará el día ${formatLegalDate(terms.endDate)}`)
    includes(tenant.parentName)
    includes(formatLegalIdNumber(tenant.guardianTypeId, tenant.guardianIdNumber))

    includes(`recibo de la habitación número ${room.number} de la cual`)
    includes(`Habitación ${room.number}: ${room.description}`)
    if (room.kitchenText) includes(`haciendo salvedad de que ${room.kitchenText} Un lavaplatos`)

    let position = 0
    for (const clause of CLAUSES) {
      const next = text.indexOf(clause, position)
      assert.ok(next >= 0, `${clause} is missing or out of order`)
      position = next + clause.length
    }

    const signaturePage = pages[pages.length - 1]
    assert.equal(signaturePage.imageCount, 1, "the landlord signature is on the last page")
    for (const line of ["Dg 67 N° 1a-74, Edificio Ventus", "Torre B2 Apto 406", "Huella índice derecho"]) {
      assert.ok(signaturePage.text.includes(line), `${line} is not on the signature page`)
    }
  })
}

test("a cédula has thousands dots, and other documents stay as stored", () => {
  assert.equal(formatLegalIdNumber("cc", "1234567"), "1.234.567")
  assert.equal(formatLegalIdNumber("CC", "1.234.567"), "1.234.567")
  assert.equal(formatLegalIdNumber("PP", "1234567"), "1234567")
})

test("only 15 de mayo forbids cigarettes, and only Canapro names the tenant in the guarantor note", () => {
  for (const data of fixtures) {
    const text = JSON.stringify(buildContractBlocks(data))
    const isCanapro = /canapro/i.test(data.house.name)
    assert.equal(text.includes("alcohólicas, cigarrillo y/o"), !isCanapro)
    assert.equal(text.includes(`padre o madre de ${data.tenant.name}`), isCanapro)
  }
})

test("every character of the contract text exists in the PDF font", async () => {
  const pdf = await PDFDocument.create()
  const clean = createPdfTextSanitizer(await pdf.embedFont(StandardFonts.Helvetica))
  for (const data of fixtures) {
    for (const block of buildContractBlocks(data)) {
      if ("text" in block) assert.equal(clean(block.text).replace(/\s+/g, " "), block.text.replace(/\s+/g, " "))
    }
  }
})
