
import * as pdfjsLib from 'pdfjs-dist/webpack.mjs'
import { PersonalisationDetails } from './types'

const isInvoiceStart = (page: ExtractedPage): boolean =>
    page.items[0].str === 'Delivery Address'

export type ExtractedPage = {
    sourceFile: File
    pageNumber: number
    items: any[]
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


        const items = content.items
            .filter(item => 'str' in item)
            .filter(item => item.str.trim() !== '')

        pages.push({
            sourceFile,
            pageNumber,
            items
        })
    }

    return pages
}

export function groupInvoicePages(
    pages: ExtractedPage[]
): ExtractedPage[][] {
    const invoices: ExtractedPage[][] = []

    for (const page of pages) {
        if (page.items[0].str === 'Delivery Address') {
            invoices.push([page])
        } else if (invoices.length > 0) {
            invoices[invoices.length - 1].push(page)
        } else {
            console.warn('Page does not appear to belong to an invoice:', page)
        }
    }

    return invoices
}

export function getInvoicePagesItems(invoicePages: ExtractedPage[][]): string[][] {
    const pageItemList = []
    for (const pages of invoicePages) {
        const items = pages.flatMap(page => page.items)
        pageItemList.push(items)
    }
    return pageItemList
}

function parsePersonalisation(
    position: string,
    message: string,
    font: string
): PersonalisationDetails[] {
    const details: PersonalisationDetails[] = []

    const parts = message.split(' || ')

    for (const part of parts) {
        const match = part.match(/^(.+?) Text : (.+)$/)

        if (!match) continue

        details.push({
            position: match[1],
            font: font.toLowerCase() as PersonalisationDetails['font'],
            text: match[2]
        })
    }

    return details
}