import { PDFDocument } from 'pdf-lib'
import { Invoice } from './types'

export const createPrintPdf = async (
    invoices: Invoice[],
    files: File[]
): Promise<Blob> => {

    const outputPdf = await PDFDocument.create()

    // Cache loaded source PDFs so we don't repeatedly load them.
    const sourcePdfs = new Map<string, PDFDocument>()

    for (const invoice of invoices) {
        const {
            sourceFileName,
            inputFilePageRange: [startPage, endPage]
        } = invoice.sourceFileDetails

        let sourcePdf = sourcePdfs.get(sourceFileName)

        if (!sourcePdf) {
            const file = files.find(file => file.name === sourceFileName)

            if (!file) {
                throw new Error(`Could not find source PDF: ${sourceFileName}`)
            }

            sourcePdf = await PDFDocument.load(await file.arrayBuffer())
            sourcePdfs.set(sourceFileName, sourcePdf)
        }

        // PDF-lib uses zero-based page indices.
        const pageIndices = Array.from(
            { length: endPage - startPage + 1 },
            (_, index) => startPage - 1 + index
        )

        const copiedPages = await outputPdf.copyPages(
            sourcePdf,
            pageIndices
        )

        copiedPages.forEach(page => outputPdf.addPage(page))
    }

    const pdfBytes = await outputPdf.save()

    return new Blob([pdfBytes as BlobPart], {
        type: 'application/pdf'
    })
}