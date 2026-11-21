
import * as pdfjsLib from 'pdfjs-dist/webpack.mjs'

export async function extractPdfText(file: Blob): Promise<void> {
    const buffer = await file.arrayBuffer()

    const pdf = await pdfjsLib.getDocument({
        data: new Uint8Array(buffer)
    }).promise

    console.log(`Pages: ${pdf.numPages}`)

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const page = await pdf.getPage(pageNumber)
        const content = await page.getTextContent()

        const text = content.items
            .filter(item => 'str' in item)
            .map(item => item.str)
            .join(' --- ')

        console.log(`Page ${pageNumber}:`)
        console.log(text)
    }
}
