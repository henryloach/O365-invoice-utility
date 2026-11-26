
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
        console.log('pagenumber', pageNumber)
        const content = await page.getTextContent()
        const operatorList = await page.getOperatorList()

        console.log(content.items)

        for (let i = 0; i < operatorList.fnArray.length; i++) {
            const operation = operatorList.fnArray[i]

            const name = Object.entries(pdfjsLib.OPS)
                .find(([, value]) => value === operation)?.[0]
            if (name === 'paintImageXObject' || name === 'paintJpegXObject') {
                console.log(name, operatorList.argsArray[i])
                const imageId = operatorList.argsArray[i][0]
        
                page.objs.get(imageId, (image: any) => {
                    console.log('Image object:', image)
                })
            }
        }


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
