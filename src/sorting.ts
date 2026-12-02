import { Invoice } from "./types"

export type SortProperty =
| 'shippingGroup'
| 'warehouse'
| 'giftWrap'

const shippingGroupRank: Record<Invoice['shipping'], number> = {
    Globale: 0,
    Asendia: 0,
    DHLExpress: 0,
    Collection: 1,
    DPD: 2,
    RM48: 2,
    RM24: 2
}
type Warehouse = 'WH1' | 'WH2' | 'Mixed' | 'Unknown'

const warehouseRank: Record<Warehouse, number> = {
    WH1: 0,
    WH2: 1,
    Mixed: 2,
    Unknown: 3
}


const getWarehouse = (invoice: Invoice): Warehouse => {
    const hasWH1 = invoice.items.some(item => item.location.startsWith('W1'))
    const hasWH2 = invoice.items.some(item => item.location.startsWith('W2'))

    if (hasWH1 && hasWH2) return 'Mixed'
    if (hasWH1) return 'WH1'
    if (hasWH2) return 'WH2'

    return 'Unknown'
}

const sortComparators: Record<SortProperty, (a: Invoice, b: Invoice) => number> = {
    shippingGroup: (a, b) =>
        shippingGroupRank[a.shipping] - 
        shippingGroupRank[b.shipping],

    warehouse: (a, b) =>
        warehouseRank[getWarehouse(a)] -
        warehouseRank[getWarehouse(b)],

    giftWrap: (a, b) => {
        const aHasGiftWrap = a.items.some(item => item.giftWrap !== undefined)
        const bHasGiftWrap = b.items.some(item => item.giftWrap !== undefined)

        if (aHasGiftWrap && !bHasGiftWrap) return -1
        if (!aHasGiftWrap && bHasGiftWrap) return 1
        return 0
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