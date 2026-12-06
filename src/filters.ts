import { Invoice } from "./types"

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
    return invoices.filter(invoice => invoice.items.some(item => item.giftWrap))
}

export const filterDPD = (invoices: Invoice[]) => {
    return invoices.filter(invoice => invoice.shipping === 'DPD')
}