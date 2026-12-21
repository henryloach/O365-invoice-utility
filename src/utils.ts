
import * as pdfjsLib from 'pdfjs-dist/webpack.mjs'
import { Collection, Domestic, International, Invoice, Item, PersonalisationDetails, LoadedFile } from './types'

type TokenGroup = {
    groupType: 'pre-item' | 'item' | 'personalisation' | 'gift wrap' | 'gift card' | 'gift tag' | 'free gift' | 'personalisation continued',
    groupTokens: PositionedToken[]
}

type ExtractedPage = {
    headerImage?: 'Farrar & Tanner' | 'Swiss' | 'Gerber' | 'Buck' | 'Multi-Tool'
    sourceFile: LoadedFile
    pageNumber: number
    items: any[]
}

type tokenisedInvoice = {
    store: 'Farrar & Tanner' | 'Swiss' | 'Gerber' | 'Buck' | 'Multi-Tool'
    tokens: PositionedToken[]
    sourceFile: LoadedFile
    pageRange: [number, number]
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
        if (page.items.length === 0) {
            console.warn('Skipping blank page:', page.pageNumber)
            continue
        }
        if (page.items[0]?.str === 'Delivery Address') {
            invoiceGroups.push([page])
        } else if (invoiceGroups.length > 0) {
            invoiceGroups[invoiceGroups.length - 1].push(page)
        } else {
            console.warn('Page does not appear to belong to an invoice:', page)
        }
    }

    return invoiceGroups
}

async function parsePages(sourceFile: LoadedFile): Promise<ExtractedPage[]> {

    type Shop = NonNullable<ExtractedPage['headerImage']>

    const imageMap = new Map<number, Shop>([
        [331, 'Farrar & Tanner'],
        [841, 'Farrar & Tanner'],
        [318, 'Swiss'],
        [273, 'Multi-Tool'],
        [180, 'Gerber'],
        [188, 'Buck']
    ])

    const buffer = await sourceFile.file.arrayBuffer()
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

export async function parseInvoices(
    sourceFile: LoadedFile
): Promise<Invoice[]> {
    try {
        const pages = await parsePages(sourceFile)
        const invoiceGroups = groupInvoicePages(pages)
        const tokenisedInvoices = tokeniseInvoices(invoiceGroups)
        const invoices = tokenisedInvoices.map(tokeniseInvoice => parseInvoiceTokens(tokeniseInvoice))
        return invoices
    } catch (error) {
        console.error(`Failed to parse ${sourceFile.file.name}:`, error)

        window.alert(
            `File: ${sourceFile.file.name} failed to Load.\nContact Chris.\n\nError:\n${error}`
        )

        return []
    }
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

function parseInvoiceTokens(tokenisedInvoice: tokenisedInvoice): Invoice {
    const { tokens, store } = tokenisedInvoice
    const sourceFileDetails = {
        sourceFile: tokenisedInvoice.sourceFile,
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
                const { sku, name, location, quantity } = parseItemBasics(groupTokens, headings)
                itemConstruct.sku = sku
                itemConstruct.name = name
                itemConstruct.location = location
                itemConstruct.quantity = quantity
            }
            if (groupType === 'personalisation') {
                itemConstruct.personalisation = parsePersonalisationDetails(groupTokens, headings, orderId)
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
        const item = itemConstruct as Item
        identifyPrinting(item)
        invoiceConstruct.items.push(item)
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
    while (!overlapsX(tokens[index], headings.location)) {
        name += tokens[index].str
        index += 1
    }
    const locationStartIndex = tokens.findIndex(token => overlapsX(token, headings.location))
    let location = ''
    index = locationStartIndex
    while (overlapsX(tokens[index], headings.location) || overlapsX(tokens[index], tokens[index - 1])) {
        location += tokens[index].str
        index += 1
    }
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
            if (groupType === 'personalisation continued') {
                const personalisationStart = tokenGroups.pop()?.groupTokens
                groupTokens = [...personalisationStart as PositionedToken[], ...groupTokens]
                tokenGroups.push({groupType: 'personalisation', groupTokens})
            } else {
                tokenGroups.push({groupType, groupTokens})
            }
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
    headings: any,
    orderId: string
): PersonalisationDetails[] {
    const type = getPersonalisationType(tokens[0])

    if (!type) {
        console.warn('Unknown personalisation type:', tokens)
        return []
    }

    const positionLabelIndex = tokens.findIndex(
        token => token.str === 'Positional Options:'
    )

    const messageLabelIndex = tokens.findIndex(
        token => token.str === 'Message:'
    )

    const fontLabelIndex = tokens.findIndex(
        token => token.str === 'Font Type:'
    )

    if (messageLabelIndex === -1) {
        console.warn('Missing Message label:', tokens)
        return []
    }

    // Find the end of the positional options section
    const positionEndIndex = fontLabelIndex > positionLabelIndex
        ? fontLabelIndex
        : messageLabelIndex

    const defaultPosition = positionLabelIndex === -1
        ? ''
        : tokens
            .slice(positionLabelIndex + 1, positionEndIndex)
            .map(token => token.str)
            .join(' ')

    // Find the end of the message section
    const messageEndIndex = fontLabelIndex > messageLabelIndex
        ? fontLabelIndex
        : tokens.findIndex((token, index) =>
            index > messageLabelIndex && isTokenQuantity(token, headings)
        )

    if (messageEndIndex === -1) {
        console.warn('Could not find end of personalisation message:', tokens)
        return []
    }

    const font = fontLabelIndex === -1
        ? 'serif'
        : tokens[fontLabelIndex + 1]?.str.toLowerCase()

    if (!font) {
        console.warn('Could not determine font:', tokens)
        return []
    }

    const messageTokens = tokens.slice(
        messageLabelIndex + 1,
        messageEndIndex
    )

    // Phone orders: each message is a separate token
    if (!messageTokens.some(token => token.str.includes('Text :'))) {
        return messageTokens.flatMap(token => {
            const match = token.str.match(/^(.+?):\s*(.+)$/)

            if (!match) {
                console.warn(`Could not parse personalisation message for order ${orderId}`)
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

    // Standard orders: messages may contain multiple personalisations
    const message = messageTokens
        .map(token => token.str)
        .join(' ')

    return message.split(' || ').flatMap(part => {
        const match = part.match(/^(?:(.+?) )?Text : (.+)$/)

        if (!match) {
            console.warn(`Could not parse personalisation message for order ${orderId}`)
            return []
        }

        const position = match[1] ?? defaultPosition

        if (!position) {
            console.warn(`Could not determine personalisation position for order ${orderId}`)
            return []
        }

        return [{
            type,
            position,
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
    if (tokens[0].str === 'Personalised') return 'personalisation'
    if (tokens[0].str === 'FREE GIFT:') return 'free gift'
    if (tokens[0].str === 'Gift wrap:') return 'gift wrap'
    if (tokens[0].str === 'Gift card:' && tokens[1].str === 'Plain Gift Tag') return 'gift tag'
    if (tokens[0].str === 'Gift card:') return 'gift card'
    if (tokens[0].str === 'To:') return 'gift tag'
    if (tokens[0].str === 'Message:') return 'personalisation continued'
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

function getPersonalisationType(
    token: PositionedToken
): PersonalisationDetails['type'] | undefined {
    switch (token.str) {
        case 'Engraved':
            return 'engraving'
        case 'Personalised':
            return 'engraving'
        case 'Embossed':
            return 'embossing'
        case 'Embroidered':
            return 'embroidery'
        default:
            return undefined
    }
}

function identifyPrinting(item: Item) {
    const nameAndSku = `${item.name} ${item.sku}`.toLocaleLowerCase() // for malformed SKUs
    if (!nameAndSku.includes('victorinox')) return
    if (nameAndSku.includes('wood') && !nameAndSku.includes('first')) return
    if (nameAndSku.includes('alox')) return
    if (nameAndSku.includes('silvertech')) return
    if (nameAndSku.includes('swiss tool')) return
    if (nameAndSku.includes('swisstool')) return
    if (!item.personalisation) return
    for (const personalisation of item.personalisation) {
        if (
            personalisation.position.toLowerCase().includes('handle')
        ||  personalisation.position.toLowerCase().includes('scale')
        ) personalisation.type = 'printing'
    }
}