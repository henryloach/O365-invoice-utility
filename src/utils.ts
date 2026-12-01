
import * as pdfjsLib from 'pdfjs-dist/webpack.mjs'
import { Collection, Domestic, International, Invoice, Item, PersonalisationDetails } from './types'

type TokenGroup = {
    groupType: 'pre-item' | 'item' | 'personalisation' | 'gift wrap' | 'gift card' | 'gift tag' | 'free gift',
    groupTokens: PositionedToken[]
}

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

function parseShippingMethod(shippingString: string): International | Domestic | Collection {
    if (shippingString.includes('Standard (5-10 days) Royal Mail')) return 'RM48'
    if (shippingString.includes('Express (1-3 days) Royal Mail')) return 'RM24'
    if (shippingString.includes('Next Day DPD')) return 'DPD'
    if (shippingString.includes('Globale International Shipping')) return 'Globale'
    if (shippingString.includes('DHL Express Courier')) return 'DHLExpress'
    if (shippingString.includes('Standard Tracked')) return 'Asendia'
    if (shippingString.includes('Collect In-Store')) return 'Collection'

    console.warn('Unknown shipping method:', shippingString)
    return 'Unknown' as International | Domestic | Collection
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
    const {orderId, date, time, shipping} = parseNonItemDetails(tokenGroups[0].groupTokens)

    invoiceConstruct.store = store
    invoiceConstruct.orderId = orderId
    invoiceConstruct.date = date
    invoiceConstruct.time = time
    invoiceConstruct.shipping = parseShippingMethod(shipping)
    invoiceConstruct.items = [] 
    invoiceConstruct.sourceFileDetails = sourceFileDetails

    const itemGroups = groupItemDetails(tokenGroups)

    
    for (const itemGroup of itemGroups) {
        let itemConstruct: Partial<Item> = {}
        for (const tokenGroup of itemGroup) {
            const { groupType, groupTokens } = tokenGroup
            if (groupType === 'item') {
                const { sku, name, location, quantity} = parseItemBasics(groupTokens, headings)
                itemConstruct.sku = sku
                itemConstruct.name = name
                itemConstruct.location = location
                itemConstruct.quantity = quantity
            }
            if (groupType === 'personalisation') {
                itemConstruct.personalisation = parsePersonalisationDetails(groupTokens, headings)
            }
            if (groupType === 'gift wrap') {
                itemConstruct.giftWrap = parseGiftWrap(groupTokens)
            }
            if (groupType === 'gift card') {
                itemConstruct.giftCard = true
            } else {
                itemConstruct.giftCard = false
            }
        }
        invoiceConstruct.items.push(itemConstruct as Item)
    }

    if (!validateInvoice(invoiceConstruct as Invoice)) {
        console.warn('Invalid invoice structure:', invoiceConstruct)
    }    
    return invoiceConstruct as Invoice
}

function validateInvoice(invoice: Invoice): boolean {
    if (!invoice.store || !invoice.orderId || !invoice.date || !invoice.time || !invoice.shipping || !invoice.items || !invoice.sourceFileDetails) {
        return false
    }

    if (!Array.isArray(invoice.items) || invoice.items.length === 0) {
        return false
    }

    for (const item of invoice.items) {
        if (!item.sku || !item.hasOwnProperty('name') || !item.location || typeof item.quantity !== 'number') {
            return false
        }
    }

    return true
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
    const quantityString = tokens.find(token => overlapsX(token, headings.quantity))?.str ?? ''
    const quantity = Number.parseInt(quantityString) ?? ''

    return {sku, name, location, packaging, quantity}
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

function isTokenQuantity(token: PositionedToken, headings: any): boolean {
    return isPositiveInt(token.str) && overlapsX(token, headings.quantity)
}

function groupTokens(tokens: PositionedToken[], headings: any): TokenGroup[] {
    const tokenGroups: TokenGroup[] = []
    
    const tickIndex = tokens.findIndex(token => token.str === 'Tick')
    
    const preItemTokens = tokens.slice(0, tickIndex + 1)
    const itemTokens = tokens.slice(tickIndex + 1)
    tokenGroups.push({groupType: 'pre-item', groupTokens: preItemTokens})

    
    let groupTokens: PositionedToken[] = []
    for (const token of itemTokens) {
        groupTokens.push(token)
        if (isTokenQuantity(token, headings)) {
            const groupType = getTokenGroupType(groupTokens)
            tokenGroups.push({groupType, groupTokens})
            groupTokens = []
        }
    }
    if (groupTokens.length > 0) {
        console.warn('Tokens remaining after final quantity:', groupTokens)
    }
    return tokenGroups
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

function parsePersonalisationDetails(
    tokens: PositionedToken[],
    headings: any
): PersonalisationDetails[] {
    const type = getPersonalisationType(tokens[0])

    if (!type) {
        console.warn('Unknown personalisation type:', tokens)
        return []
    }

    const messageLabelIndex = tokens.findIndex(
        token => token.str === 'Message:'
    )

    if (messageLabelIndex === -1) {
        console.warn('Missing Message label:', tokens)
        return []
    }

    const fontLabelIndex = tokens.findIndex(
        token => token.str === 'Font Type:'
    )

    const messageEndIndex = fontLabelIndex === -1
        ? tokens.findIndex((token, index) =>
            index > messageLabelIndex && isTokenQuantity(token, headings)
        )
        : fontLabelIndex

    if (messageEndIndex === -1) {
        console.warn('Could not find end of personalisation message:', tokens)
        return []
    }

    const message = tokens
        .slice(messageLabelIndex + 1, messageEndIndex)
        .map(token => token.str)
        .join(' ')

    const font = fontLabelIndex === -1
        ? 'serif' // Replace with the actual default font for embossing
        : tokens[fontLabelIndex + 1]?.str.toLowerCase()

    if (!message.trim() || !font) {
        console.warn('Incomplete personalisation details:', tokens)
        return []
    }

    return message.split(' || ').flatMap(part => {
        const match = part.match(/^(.+?) Text : (.+)$/)

        if (!match) {
            console.warn('Could not parse personalisation message:', part)
            return []
        }

        return [{
            type,
            position: match[1],
            font: font as PersonalisationDetails['font'],
            text: match[2]
        }]
    })
}

function parseGiftWrap(tokens: PositionedToken[]): Item['giftWrap'] {
    if (tokens[1].str.toLowerCase().includes('blue ribbon')) return 'blue ribbon'
    if (tokens[1].str.toLowerCase().includes('red ribbon')) return 'red ribbon'
    console.warn('gift wrap parse error')
}

function getTokenGroupType(tokens: PositionedToken[]): TokenGroup['groupType'] {
    if (tokens[0].str === 'Engraved') return 'personalisation'
    if (tokens[0].str === 'Embossed') return 'personalisation'
    if (tokens[0].str === 'Embroidered') return 'personalisation'
    if (tokens[0].str === 'FREE GIFT:') return 'free gift'
    if (tokens[0].str === 'Gift wrap:') return 'gift wrap'
    if (tokens[0].str === 'Gift card:' && tokens[1].str === 'Plain Gift Tag') return 'gift tag'
    if (tokens[0].str === 'Gift card:') return 'gift card'
    if (tokens[0].str === 'To:') return 'gift tag'
    return 'item'
}

function groupItemDetails(tokenGroups: TokenGroup[]): TokenGroup[][] {
    const itemGroups: TokenGroup[][] = []

    for (const group of tokenGroups) {
        if (group.groupType === 'pre-item') continue

        if (group.groupType === 'item') {
            itemGroups.push([group])
        } else {
            const previousItemGroup = itemGroups[itemGroups.length - 1]

            if (!previousItemGroup) {
                console.warn('Found non-item group before first item:', group)
                continue
            }

            previousItemGroup.push(group)
        }
    }

    return itemGroups
}

function valueAfterLabel(
    tokens: PositionedToken[],
    label: string
): string | undefined {
    const index = tokens.findIndex(token => token.str === label)

    if (index === -1 || index + 1 >= tokens.length) {
        return undefined
    }

    return tokens[index + 1].str
}

function tokensBetweenLabels(
    tokens: PositionedToken[],
    startLabel: string,
    endLabel: string
): PositionedToken[] | undefined {
    const startIndex = tokens.findIndex(token => token.str === startLabel)

    if (startIndex === -1) return undefined

    const endIndex = tokens.findIndex(
        (token, index) => index > startIndex && token.str === endLabel
    )

    if (endIndex === -1) return undefined

    return tokens.slice(startIndex + 1, endIndex)
}

function getPersonalisationType(
    token: PositionedToken
): PersonalisationDetails['type'] | undefined {
    switch (token.str) {
        case 'Engraved':
            return 'engraving'
        case 'Embossed':
            return 'embossing'
        case 'Embroidered':
            return 'embroidery'
        default:
            return undefined
    }
}