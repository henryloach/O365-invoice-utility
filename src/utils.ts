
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
    tokens: PositionedToken[]
    sourceFile: File
    pageRange : [number, number]
}

type PositionedToken = {
    str: string
    x: number
    y: number
    width: number
    height: number
    right: number
}

function positionToken(token: any): PositionedToken {
    const x = token.transform[4]
    const y = token.transform[5]

    return {
        str: token.str,
        x,
        y,
        width: token.width,
        height: token.height,
        right: x + token.width
    }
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

    // console.log('pages', pages)
    // console.log('invoiceGroups', invoiceGroups)
    // console.log('tokenisedInvoices', tokenisedInvoices)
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
            tokens: group.flatMap(page => page.items.map(item => positionToken(item))),
            sourceFile: group[0].sourceFile
        }
    })
}

// TODO: Implement the parseInvoiceTokens function to convert tokenised invoices into Invoice objects. This will involve extracting relevant information from the tokens and populating the Invoice fields accordingly.
function parseInvoiceTokens(tokenisedInvoice: tokenisedInvoice): Invoice {
    const { tokens, store } = tokenisedInvoice
    const sourceFileDetails = {
        sourceFileName: tokenisedInvoice.sourceFile.name,
        inputFilePageRange: tokenisedInvoice.pageRange
    }
    
    const invoiceConstruct: Partial<Invoice> = {}
    const headings = findHeadings(tokens)
    const tokenGroups = groupTokens(tokens, headings)
    console.log(tokenGroups)

    const {orderId, date, time, shipping} = parseNonItemDetails(tokenGroups[0])

    invoiceConstruct.store = store
    invoiceConstruct.orderId = orderId
    invoiceConstruct.date = date
    invoiceConstruct.time = time
    invoiceConstruct.shipping = shipping
    invoiceConstruct.sourceFileDetails = sourceFileDetails
    invoiceConstruct.items = [] 

    let itemConstruct: Partial<Item> = {}

    for (const tokenGroup of tokenGroups.slice(1)) {
        const tokenString = tokenGroup[0].str
        // Ignore for Now 
        if ( tokenString === 'Engraved' || tokenString === 'Embroidered' ||  tokenString === 'Embossed') {
            itemConstruct.personalisation = parsePersonalisationDetails(tokenGroup)
            continue
        }
        if ( tokenString === 'Gift wrap:') continue
        // {
        //     itemConstruct.giftWrap = parseGiftWrap(tokenGroup)
        // }
        if ( tokenString === 'Gift tag') continue
        if ( tokenString === 'Gift card:') continue 
        if ( tokenString === 'FREE GIFT:') continue
        if ( tokenString === 'To:') continue
        // && token != 'Gift tag'
        // && token != 'Gift Card:'
        // && token != 'Gift card:'
        // && token != 'FREE GIFT:'  
        // && token != 'To:'
        
        if (itemConstruct.hasOwnProperty('sku')) {
            invoiceConstruct.items.push(itemConstruct as Item)
            itemConstruct = {}
        }
        const {sku, name, location, quantity, quantityIndex} = parseItemBasics(tokenGroup, headings)

        itemConstruct.sku = sku
        itemConstruct.name = name
        itemConstruct.location = location
        itemConstruct.quantity = quantity
    } 

    return invoiceConstruct as Invoice
}

function parseItemBasics(tokens: PositionedToken[], headings: any) {
    let index = 0
    let sku = ''
    while (overlapsX(tokens[index], headings.sku) || overlapsX(tokens[index], tokens[index - 1])) {
        sku += tokens[index].str 
        index += 1
    }
    let name = ''
    while (overlapsX(tokens[index], headings.name) || overlapsX(tokens[index], tokens[index - 1])) {
        name += tokens[index].str
        index += 1
    }
    const location = tokens.slice(index).find(token => overlapsX(token, headings.location))?.str ?? ''
    const packaging = tokens.slice(index).find(token => overlapsX(token, headings.packaging))?.str ?? ''
    const relativeQuantityIndex = tokens.slice(index).findIndex(
        token => overlapsX(token, headings.quantity)
    )
    const quantityIndex = index + relativeQuantityIndex
    const quantity = Number.parseInt(tokens[quantityIndex]?.str) ?? ''

    return {sku, name, location, packaging, quantity, quantityIndex}
}

function overlapsX(a: PositionedToken, b: PositionedToken): boolean {
    return a.x < b.right && b.x < a.right
}

function parseNonItemDetails(tokens: PositionedToken[]) {

    const orderId = tokens[
        tokens.findIndex(token => token.str === 'Order Number:') + 1
    ].str

    const [date, time] = tokens[
        tokens.findIndex(token => token.str === 'Order Date:') + 1
    ].str.split(' ')

    const shipping = tokens[
        tokens.findIndex(token => token.str === 'Delivery Method') + 1
    ].str as Invoice['shipping']

    return {orderId, date, time, shipping}
}

function isPositiveInt(value: string): boolean {
    return /^[1-9]\d*$/.test(value)
}

function indexOfNextQuantity(tokens: PositionedToken[], startIndex: number, headings: any) {
    for (let index = startIndex; index <= tokens.length; index++) {
        const token = tokens[index]
        if (isTokenQuantity(token, headings)) return index
    }
    console.warn('Unreachable')
    return -1
}

function isTokenQuantity(token: PositionedToken, headings: any) {
    if (isPositiveInt(token.str) && overlapsX(token, headings.quantity)) return true
}

function groupTokens(tokens: PositionedToken[], headings: any): PositionedToken[][] {
    const groupedTokens = []
    
    const tickIndex = tokens.findIndex(token => token.str === 'Tick')
    
    const preItemTokens = tokens.slice(0, tickIndex + 1)
    const itemTokens = tokens.slice(tickIndex + 1)
    groupedTokens.push(preItemTokens)

    let group = []
    for (const token of itemTokens) {
        group.push(token)
        if (isTokenQuantity(token, headings)) {
            groupedTokens.push(group)
            group = []
        }
    }
    if (group.length > 0) {
        console.warn('Tokens remaining after final quantity:', group)
    }
    return groupedTokens
}

function findHeadings(tokens: PositionedToken[]) {
    const headingNames = 
        [
        'SKU',
        'Product',
        'Location',
        'Package In',
        'QTY',
        'Tick'
        ]
    for (let i = 0; i <= tokens.length - headingNames.length; i++) {
        const window = tokens.slice(i, i + headingNames.length)

        if (window.every((token, index) =>
            token.str === headingNames[index]
        )) {
            return {
                sku: window[0],
                name: window[1],
                location: window[2],
                packaging: window[3],
                quantity: window[4],
                tick: window[5]
            }
        }
    }

    throw new Error('Could not find invoice column headings')
}

function parsePersonalisationDetails(tokens: PositionedToken[]): PersonalisationDetails[] {
    return [{
        type: 'engraving',
        position : 'foo',
        text: 'foo',
        font : 'serif'
    }]
}

function parseGiftWrap(tokens: PersonalisationDetails[]) {
    return 'blue ribbon' // as Item<giftWrap> // ???
}