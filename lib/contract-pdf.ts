import { readFile } from "node:fs/promises"
import path from "node:path"
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage } from "pdf-lib"
import { buildContractBlocks, type ContractPdfData, type ContractRow } from "@/lib/contract-template"
import { createPdfTextSanitizer, wrapText } from "@/lib/report-format"

const PAGE = { width: 612, height: 792, margin: 60 }
const CONTENT_WIDTH = PAGE.width - PAGE.margin * 2
const BODY = { size: 10, line: 14 }
const TABLE = { size: 9.5, line: 13, padding: 5, labelWidth: 235 }
const SIGNATURE = { columnGap: 24, size: 9.5, line: 13, imageWidth: 112, imageHeight: 62, fingerprint: 72 }
const INK = rgb(0.1, 0.1, 0.1)
const LINE = rgb(0.72, 0.72, 0.72)
const TITLE_FILL = rgb(0.94, 0.94, 0.94)

export async function renderContractPdf(data: ContractPdfData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  pdf.setTitle(`Contrato habitación ${data.room.number} - ${data.house.name}`)
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const signature = await pdf.embedPng(await readFile(path.join(process.cwd(), "public/branding/signature.png")))
  const clean = createPdfTextSanitizer(font)

  let page = pdf.addPage([PAGE.width, PAGE.height])
  let y = PAGE.height - PAGE.margin

  /** Starts a new page when the next `height` points do not fit. */
  const reserve = (height: number) => {
    if (y - height >= PAGE.margin) return
    page = pdf.addPage([PAGE.width, PAGE.height])
    y = PAGE.height - PAGE.margin
  }

  const drawLines = (lines: string[], x: number, top: number, size: number, lineHeight: number, useFont: PDFFont) => {
    lines.forEach((line, index) =>
      page.drawText(line, { x, y: top - size - index * lineHeight, size, font: useFont, color: INK })
    )
  }

  const drawCentered = (text: string, size: number, lineHeight: number) => {
    for (const line of wrapText(clean(text), bold, size, CONTENT_WIDTH)) {
      const x = (PAGE.width - bold.widthOfTextAtSize(line, size)) / 2
      drawLines([line], x, y, size, lineHeight, bold)
      y -= lineHeight
    }
  }

  const drawParagraphs = (text: string, indent = 0, marker = "") => {
    text.split(/\n+/).forEach((paragraph, index) => {
      const lines = wrapText(clean(paragraph), font, BODY.size, CONTENT_WIDTH - indent)
      // Two lines at least stay together, so no paragraph leaves a single line at the end of a page.
      reserve(Math.min(lines.length, 2) * BODY.line)
      if (marker && index === 0) drawLines([marker], PAGE.margin, y, BODY.size, BODY.line, font)
      for (const line of lines) {
        reserve(BODY.line)
        drawLines([line], PAGE.margin + indent, y, BODY.size, BODY.line, font)
        y -= BODY.line
      }
      y -= 6
    })
  }

  const drawTable = (rows: ContractRow[], title?: string) => {
    const valueWidth = CONTENT_WIDTH - TABLE.labelWidth
    const measured = rows.map(([label, value]) => {
      const labelLines = wrapText(clean(label), bold, TABLE.size, TABLE.labelWidth - TABLE.padding * 2)
      const valueLines = wrapText(clean(value), font, TABLE.size, valueWidth - TABLE.padding * 2)
      const height = Math.max(labelLines.length, valueLines.length) * TABLE.line + TABLE.padding * 2 - 2
      return { labelLines, valueLines, height }
    })
    const titleHeight = title ? TABLE.line + TABLE.padding * 2 : 0
    reserve(titleHeight + measured.reduce((sum, row) => sum + row.height, 0))

    const box = { borderColor: LINE, borderWidth: 0.75 }
    if (title) {
      const text = clean(title)
      page.drawRectangle({ x: PAGE.margin, y: y - titleHeight, width: CONTENT_WIDTH, height: titleHeight, color: TITLE_FILL, ...box })
      const x = (PAGE.width - bold.widthOfTextAtSize(text, TABLE.size)) / 2
      drawLines([text], x, y - TABLE.padding - 1, TABLE.size, TABLE.line, bold)
      y -= titleHeight
    }
    for (const row of measured) {
      const valueX = PAGE.margin + TABLE.labelWidth
      page.drawRectangle({ x: PAGE.margin, y: y - row.height, width: TABLE.labelWidth, height: row.height, ...box })
      page.drawRectangle({ x: valueX, y: y - row.height, width: valueWidth, height: row.height, ...box })
      drawLines(row.labelLines, PAGE.margin + TABLE.padding, y - TABLE.padding + 1, TABLE.size, TABLE.line, bold)
      drawLines(row.valueLines, valueX + TABLE.padding, y - TABLE.padding + 1, TABLE.size, TABLE.line, font)
      y -= row.height
    }
    y -= 12
  }

  const columnWidth = (CONTENT_WIDTH - SIGNATURE.columnGap) / 2
  const wrapParty = (rows: ContractRow[]) =>
    rows.flatMap(([label, value]) => wrapText(clean(`${label}: ${value}`), font, SIGNATURE.size, columnWidth))

  const drawSignature = (x: number, top: number, caption: string[], image?: PDFImage) => {
    const lineY = top - SIGNATURE.imageHeight
    if (image) {
      page.drawImage(image, { x: x + 12, y: lineY, width: SIGNATURE.imageWidth, height: SIGNATURE.imageHeight })
    }
    page.drawLine({ start: { x, y: lineY }, end: { x: x + columnWidth, y: lineY }, thickness: 0.75, color: INK })
    const lines = caption.flatMap((line) => wrapText(clean(line), font, SIGNATURE.size, columnWidth))
    drawLines(lines, x, lineY - 4, SIGNATURE.size, SIGNATURE.line, font)
    return lineY - 4 - lines.length * SIGNATURE.line
  }

  const blocks = buildContractBlocks(data)
  for (const block of blocks) {
    switch (block.kind) {
      case "title":
        drawCentered(block.text, 13, 18)
        y -= 10
        break
      case "section":
        reserve(60)
        y -= 6
        drawCentered(block.text, 12, 16)
        y -= 6
        break
      case "heading": {
        const lines = wrapText(clean(block.text), bold, BODY.size, CONTENT_WIDTH)
        // Keeps the heading with the first lines of its text.
        reserve(6 + lines.length * BODY.line + BODY.line * 2)
        y -= 6
        drawLines(lines, PAGE.margin, y, BODY.size, BODY.line, bold)
        y -= lines.length * BODY.line + 2
        break
      }
      case "text":
        drawParagraphs(block.text)
        break
      case "item":
        drawParagraphs(block.text, 18, block.marker)
        break
      case "table":
        drawTable(block.rows, block.title)
        break
      case "signatures": {
        const landlord = wrapParty(block.landlord)
        const signer = wrapParty(block.signer)
        const detailsHeight = Math.max(landlord.length, signer.length) * SIGNATURE.line
        reserve(detailsHeight + SIGNATURE.imageHeight + SIGNATURE.fingerprint + 130)
        const rightX = PAGE.margin + columnWidth + SIGNATURE.columnGap

        y -= 12
        drawLines(["EL ARRENDADOR"], PAGE.margin, y, BODY.size, BODY.line, bold)
        drawLines(["EL ARRENDATARIO"], rightX, y, BODY.size, BODY.line, bold)
        y -= 20
        drawLines(landlord, PAGE.margin, y, SIGNATURE.size, SIGNATURE.line, font)
        drawLines(signer, rightX, y, SIGNATURE.size, SIGNATURE.line, font)
        y -= detailsHeight + 16
        drawSignature(PAGE.margin, y, block.landlordCaption, signature)
        y = drawSignature(rightX, y, block.signerCaption) - 12
        page.drawRectangle({
          x: rightX,
          y: y - SIGNATURE.fingerprint,
          width: SIGNATURE.fingerprint,
          height: SIGNATURE.fingerprint,
          borderColor: LINE,
          borderWidth: 0.75,
        })
        drawLines(["Huella índice derecho"], rightX, y - SIGNATURE.fingerprint - 4, SIGNATURE.size, SIGNATURE.line, font)
        break
      }
    }
  }

  const pages = pdf.getPages()
  pages.forEach((item, index) => {
    const label = `Página ${index + 1} de ${pages.length}`
    const x = (PAGE.width - font.widthOfTextAtSize(label, 8)) / 2
    item.drawText(label, { x, y: 30, size: 8, font, color: rgb(0.45, 0.45, 0.45) })
  })

  return pdf.save()
}
