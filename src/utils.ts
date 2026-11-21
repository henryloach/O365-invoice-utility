
import * as pdfjsLib from 'pdfjs-dist/webpack.mjs'

export type ExtractedPage = {
    sourceFile: File
    pageNumber: number
    text: string
}

export async function extractPdfText(sourceFile: File): Promise<ExtractedPage[]> {
    const buffer = await sourceFile.arrayBuffer()

    const pdf = await pdfjsLib.getDocument({
        data: new Uint8Array(buffer)
    }).promise

    const pages: ExtractedPage[] = []

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const page = await pdf.getPage(pageNumber)
        const content = await page.getTextContent()

        const text = content.items
            .filter(item => 'str' in item)
            .map(item => item.str)
            .join(' ')

        pages.push({
            sourceFile,
            pageNumber,
            text
        })
    }

    return pages
}
