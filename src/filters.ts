import { flattenItems } from "./summary"
import { Invoice, Item } from "./types"

export const filterCollections = (invoices: Invoice[]) => {
    return invoices.filter(invoice => invoice.shipping === 'Collection')
}

export const filterInternationals = (invoices: Invoice[]) => {
    return invoices.filter(invoice => invoice.shipping === 'Globale' 
        || invoice.shipping === 'Asendia'
        || invoice.shipping === 'DHLExpress'
    )
}

export const filterGiftWrap = (invoices: Invoice[]) => {
    const items = flattenItems(invoices)
    return items.filter(item => item.giftWrap)
}

export const filterDPD = (invoices: Invoice[]) => {
    return invoices.filter(invoice => invoice.shipping === 'DPD')
}

export const filterByStore = (invoices: Invoice[], store: Invoice['store']) => {
    return invoices.filter(invoice => invoice.store === store )
}

export const filterItemsByWarehouse = (items: Item[], warehouse: 'W1' | 'W2') => { 
    return items.filter(item => item.location.startsWith(warehouse))
}