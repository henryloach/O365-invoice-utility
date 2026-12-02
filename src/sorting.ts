import { Invoice } from "./types"

export type SortProperty =
| 'shippingGroup'
| 'warehouse'
| 'giftOptions'
| 'sku'
| 'personalisation'
| 'shipping'
| 'store'
| 'floor'
| 'location'

const shippingGroupRank: Record<Invoice['shipping'], number> = {
    Collection: 0,
    Globale: 1,
    Asendia: 1,
    DHLExpress: 1,
    DPD: 2,
    RM48: 2,
    RM24: 2
}

type Warehouse = 'WH1' | 'WH2' | 'Mixed' | 'Unknown'

const warehouseRank: Record<Warehouse, number> = {
    Unknown: 0,
    Mixed: 1,
    WH1: 2,
    WH2: 3,
}

const shippingRank: Record<Invoice['shipping'], number> = {
    Globale: 0,
    Asendia: 1,
    DHLExpress: 2,
    Collection: 0,
    DPD: 0,
    RM24: 1,
    RM48: 2
}

const storeRank: Record<Invoice['store'], number> = {
    'Swiss': 0,
    'Multi-Tool': 1,
    'Gerber': 2,
    'Buck': 3,
    'Farrar & Tanner': 4,
}

type Floor = 'Downstairs' | 'Upstairs' | 'Mixed' | 'Unknown'

const floorRank: Record<Floor, number> = {
    Unknown: 0,
    Mixed: 1,
    Downstairs: 2,
    Upstairs: 3,
}

const getWarehouse = (invoice: Invoice): Warehouse => {
    const hasWH1 = invoice.items.some(item => item.location.startsWith('W1'))
    const hasWH2 = invoice.items.some(item => item.location.startsWith('W2'))

    if (hasWH1 && hasWH2) return 'Mixed'
    if (hasWH1) return 'WH1'
    if (hasWH2) return 'WH2'

    return 'Unknown'
}

const getFloor = (invoice: Invoice): Floor => {
    const hasDownstairs = invoice.items.some(item => /^W\dG/.test(item.location))
    const hasUpstairs = invoice.items.some(item => /^W\dU/.test(item.location))

    if (hasDownstairs && hasUpstairs) return 'Mixed'
    if (hasDownstairs) return 'Downstairs'
    if (hasUpstairs) return 'Upstairs'

    return 'Unknown'
}

type giftOptions = 'Gift Wrap' | 'Gift Card' | 'None'

const giftOptionsRank: Record<giftOptions, number> = {
    'Gift Wrap': 0,
    'Gift Card': 1,
    'None': 2,
}

const getGiftOptions = (invoice: Invoice): giftOptions => {
    const hasGiftWrap = invoice.items.some(item => item.giftWrap !== undefined)
    const hasGiftCard = invoice.items.some(item => item.giftCard)

    if (hasGiftWrap) return 'Gift Wrap'
    if (hasGiftCard) return 'Gift Card'

    return 'None'
}

const sortComparators: Record<SortProperty, (a: Invoice, b: Invoice) => number> = {
    shippingGroup: (a, b) =>
        shippingGroupRank[a.shipping] - 
        shippingGroupRank[b.shipping],

    warehouse: (a, b) =>
        warehouseRank[getWarehouse(a)] -
        warehouseRank[getWarehouse(b)],

    giftOptions: (a, b) => {
        return giftOptionsRank[getGiftOptions(a)] -
               giftOptionsRank[getGiftOptions(b)]
    },

    sku: (a, b) => {
        return a.items[0].sku.localeCompare(b.items[0].sku)
    },

    personalisation: (a, b) => {
        const aHasPersonalisation = a.items.some(item => item.personalisation !== undefined)
        const bHasPersonalisation = b.items.some(item => item.personalisation !== undefined)

        if (aHasPersonalisation && !bHasPersonalisation) return -1
        if (!aHasPersonalisation && bHasPersonalisation) return 1
        return 0
    },

    shipping: (a, b) =>
        shippingRank[a.shipping] - 
        shippingRank[b.shipping],       
        
    store: (a, b) => 
        storeRank[a.store] -
        storeRank[b.store],

    floor: (a, b) => {
        return floorRank[getFloor(a)] - floorRank[getFloor(b)]
    },

    location: (a, b) => {
        return a.items[0].location.localeCompare(b.items[0].location)
    }
}

export const sortInvoices = (
    invoices: Invoice[],
    sortOrder: SortProperty[]
    ): Invoice[] => {
        return [...sortOrder].reverse().reduce(
            (sorted, property) =>
                sorted.toSorted(sortComparators[property]),
            invoices
        )
    }

export const moveSortProperty = (
    sortOrder: SortProperty[],
    index: number,
    direction: -1 | 1
): SortProperty[] => {
    const newOrder = [...sortOrder]
    const newIndex = index + direction

    if (newIndex < 0 || newIndex >= newOrder.length) {
        return newOrder
    }

    [newOrder[index], newOrder[newIndex]] =
        [newOrder[newIndex], newOrder[index]]

    return newOrder
}