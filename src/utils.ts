
import * as pdfjsLib from 'pdfjs-dist/webpack.mjs'
import { Invoice, Item, PersonalisationDetails } from './types'

type ExtractedPage = {
    headerImage?: 'Farrar & Tanner' | 'Swiss' | 'Gerber' | 'Buck' | 'Multi-Tool'
    sourceFile: File
    pageNumber: number
    items: any[]
}

type tokenisedInvoice = {
    store: 'Farrar & Tanner' | 'Swiss' | 'Gerber' | 'Buck' | 'Multi-Tool'
    tokens: any[]
    sourceFile: File
    pageRange : [number, number]
}

function groupInvoicePages(
    pages: ExtractedPage[]
): ExtractedPage[][] {
    const invoiceGroups: ExtractedPage[][] = []

    for (const page of pages) {
        if (page.items[0].str === 'Delivery Address') {
            invoiceGroups.push([page])
        } else if (invoiceGroups.length > 0) {
            invoiceGroups[invoiceGroups.length - 1].push(page)
        } else {
            console.warn('Page does not appear to belong to an invoice:', page)
        }
    }

    return invoiceGroups
}

function getInvoicePagesItems(invoicePages: ExtractedPage[][]): string[][] {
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
            type: 'engraving', // Assuming all personalisation is engraving for now
            position: match[1],
            font: font.toLowerCase() as PersonalisationDetails['font'],
            text: match[2]
        })
    }

    return details
}

async function parsePages(sourceFile: File): Promise<ExtractedPage[]> {

    type Shop = NonNullable<ExtractedPage['headerImage']>

    const imageMap = new Map<number, Shop>([
        [331, 'Farrar & Tanner'],
        [841, 'Farrar & Tanner'],
        [318, 'Swiss'],
        [273, 'Multi-Tool'],
        [180, 'Gerber'],
        [188, 'Buck']
    ])

    const buffer = await sourceFile.arrayBuffer()
    const pdf = await pdfjsLib.getDocument({data: new Uint8Array(buffer)}).promise

    const pages: ExtractedPage[] = await Promise.all(
        Array.from({ length: pdf.numPages }, async (_, index) => {
            const pageIndex = index + 1
            const page = await pdf.getPage(pageIndex)
            const items = (await page.getTextContent())
                .items
                .filter(item => 'str' in item)
                .filter(item => item.str.trim() !== '')
            const operatorList = await page.getOperatorList()

            ////// JANK
            let headerImage: Shop | undefined

            for (let i = 0; i < operatorList.fnArray.length; i++) {
                const operation = operatorList.fnArray[i]

                if (
                    operation === pdfjsLib.OPS.paintImageXObject
                ) {
                    const args = operatorList.argsArray[i]
                    const imageWidth = args[1]

                    const shop = imageMap.get(imageWidth)

                    if (shop) {
                        headerImage = shop
                        break
                    }
                }
            }
            //////

            return {
                sourceFile,
                pageNumber: pageIndex,
                items,
                headerImage
            }
        })
    )

    return pages
}

export async function parseInvoices(sourceFile: File): Promise<Invoice[]> {
    const pages = await parsePages(sourceFile)
    const invoiceGroups = groupInvoicePages(pages)
    const tokenisedInvoices = tokeniseInvoices(invoiceGroups)
    console.log('pages', pages)
    console.log('invoiceGroups', invoiceGroups)
    console.log('tokenisedInvoices', tokenisedInvoices)
    const invoices = tokenisedInvoices.map(parseInvoiceTokens)
    return invoices
}

function tokeniseInvoices(pageGroups: ExtractedPage[][]): tokenisedInvoice[] {
    return pageGroups.map(group => {
        const store = group[0]?.headerImage

        if (!store) {
            throw new Error(
                `Could not identify store for invoice starting on page ${group[0]?.pageNumber}`
            )
        }

        return {
            store,
            pageRange: [group[0].pageNumber, group[group.length - 1].pageNumber],
            tokens: group.flatMap(page => page.items),
            sourceFile: group[0].sourceFile
        }
    })
}

// TODO: Implement the parseInvoiceTokens function to convert tokenised invoices into Invoice objects. This will involve extracting relevant information from the tokens and populating the Invoice fields accordingly.
function parseInvoiceTokens(tokenisedInvoices: tokenisedInvoice): Invoice {
    const { tokens, store } = tokenisedInvoices

    const invoiceConstruct: Partial<Invoice> = {}

    invoiceConstruct.sourceFileDetails = {
        sourceFileName: tokenisedInvoices.sourceFile.name,
        inputFilePageRange: tokenisedInvoices.pageRange
    }

    invoiceConstruct.store = store
    invoiceConstruct.orderId = tokens[
        tokens.findIndex(token => token.str === 'Order Number:') + 1
    ].str

    const [date, time] = tokens[
        tokens.findIndex(token => token.str === 'Order Date:') + 1
    ].str.split(' ')

    invoiceConstruct.date = date
    invoiceConstruct.time = time

    invoiceConstruct.shipping = tokens[
        tokens.findIndex(token => token.str === 'Delivery Method') + 1
    ].str as Invoice['shipping']

    // Items
    const itemConstruct: Partial<Item> = {}

    // SKU
    let skuSearchIndex = tokens.findIndex(token => token.str === 'Tick') + 1
    let sku: string = tokens[skuSearchIndex].str
    const skuYValue = tokens[skuSearchIndex].transform[5]

    while (tokens[skuSearchIndex + 1].transform[5] != skuYValue) {
        sku = sku + tokens[skuSearchIndex + 1].str
        skuSearchIndex += 1
    }
    itemConstruct.sku = sku
    // NAME
    let nameSearchIndex = skuSearchIndex + 1
    let name: string = tokens[nameSearchIndex].str
    const nameYValue = tokens[nameSearchIndex].transform[5]

    while (tokens[nameSearchIndex + 1].transform[5] != nameYValue) {
        name = name + tokens[nameSearchIndex + 1].str
        nameSearchIndex += 1
    }
    itemConstruct.name = name
    // Location
    let locationSearchIndex = skuSearchIndex
    while (tokens[locationSearchIndex].fontName != "g_d0_f2" 
        || tokens[locationSearchIndex].str === 'Colour:'
        || tokens[locationSearchIndex].str === 'Sheath:') locationSearchIndex += 1
    let location: string = tokens[locationSearchIndex].str
    const locationYValue = tokens[locationSearchIndex].transform[5]

    while (tokens[locationSearchIndex + 1].transform[5] != locationYValue) {
        location = location + tokens[locationSearchIndex + 1].str
        locationSearchIndex += 1
    }
    itemConstruct.location = location
    // Quantity
    const quantityIndex = locationSearchIndex + 2
    const quantiy = Number.parseInt(tokens[quantityIndex].str)
    itemConstruct.quantity = quantiy
    if (typeof quantiy != 'number') console.log('quantity parse warning')
    //

    invoiceConstruct.items = [itemConstruct as Item]

    return invoiceConstruct as Invoice
}