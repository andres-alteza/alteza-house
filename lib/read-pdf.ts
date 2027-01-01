import { inflateSync } from "node:zlib"
import { PDFArray, PDFDocument, PDFName, PDFRawStream } from "pdf-lib"

/** For tests: reads back the text drawn on each page, and how many images the page uses. */
export async function readPdf(bytes: Uint8Array) {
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
