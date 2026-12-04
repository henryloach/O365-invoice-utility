import { Invoice } from './types'

const countCollections = (invoices: Invoice[]) => {
    return invoices.filter(invoice => invoice.shipping === 'Collection').length
}

const countInternationals = (invoices: Invoice[]) => {
    return invoices.filter(invoice => invoice.shipping === 'Globale' 
        || invoice.shipping === 'Asendia'
        || invoice.shipping === 'DHLExpress'
    ).length
}

const countGiftWrap = (invoices: Invoice[]) => {
    return invoices.filter(invoice => invoice.items.some(item => item.giftWrap)).length
}

const countDPD = (invoices: Invoice[]) => {
    return invoices.filter(invoice => invoice.shipping === 'DPD').length
}

const countOrders = (invoices: Invoice[]) => invoices.length

const countItems = (invoices: Invoice[]) => {
    return invoices.flatMap(invoice => invoice.items.map(_ => _)).length
}

const countPersonalised = (invoices: Invoice[]) => {
    return invoices.flatMap(invoice => {
        return invoice.items.filter(item => item.personalisation)
    }).length
}

export const generateSummary = (invoices: Invoice[]) => {
    return {
        orders : countOrders(invoices),
        items : countItems(invoices),
        international : countInternationals(invoices),
        dpd : countDPD(invoices),
        personalised : countPersonalised(invoices),
        giftWrap : countGiftWrap(invoices), 
        collections: countCollections(invoices)
    }
}
