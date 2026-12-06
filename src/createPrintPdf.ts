import { PDFDocument } from 'pdf-lib'
import { Invoice } from './types'

export const createPrintPdf = async (
    invoices: Invoice[],
    files: File[]
): Promise<Blob> => {
    const totalInputSize = files.reduce((total, file) => total + file.size, 0)

    console.log(`Original PDFs total size: ${(totalInputSize / 1024 / 1024).toFixed(2)} MB`)

    console.time('Total PDF generation')

    const outputPdf = await PDFDocument.create()
    const sourcePdfs = new Map<string, PDFDocument>()

    console.time('Copying invoice pages')

    for (const invoice of invoices) {
        const {
            sourceFile,
            inputFilePageRange: [startPage, endPage]
        } = invoice.sourceFileDetails

        const sourceFileName = sourceFile.file.name

        let sourcePdf = sourcePdfs.get(sourceFileName)

        if (!sourcePdf) {
            const file = files.find(file => file.name === sourceFileName)

            if (!file) {
                throw new Error(`Could not find source PDF: ${sourceFileName}`)
            }

            console.time(`Loading ${sourceFileName}`)
            sourcePdf = await PDFDocument.load(await file.arrayBuffer())
            console.timeEnd(`Loading ${sourceFileName}`)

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

    console.timeEnd('Copying invoice pages')

    console.time('Saving output PDF')

    const pdfBytes = await outputPdf.save()
    console.log(`Generated PDF size: ${(pdfBytes.byteLength / 1024 / 1024).toFixed(2)} MB`)

    console.timeEnd('Saving output PDF')
    console.timeEnd('Total PDF generation')

    return new Blob([pdfBytes as BlobPart], {
        type: 'application/pdf'
    })
}