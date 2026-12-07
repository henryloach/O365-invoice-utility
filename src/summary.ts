import { Invoice } from './types'
import { filterCollections, filterInternationals, filterGiftWrap, filterDPD } from './filters'

const countCollections = (invoices: Invoice[]) => {
    return filterCollections(invoices).length
}

const countInternationals = (invoices: Invoice[]) => {
    return filterInternationals(invoices).length
}

const countGiftWrap = (invoices: Invoice[]) => {
    return filterGiftWrap(invoices).length
}

const countDPD = (invoices: Invoice[]) => {
    return filterDPD(invoices).length
}

const countOrders = (invoices: Invoice[]) => invoices.length

export const flattenItems = (invoices: Invoice[]) => {
    return invoices.flatMap(invoice => invoice.items.map(_ => _))
}

const countItems = (invoices: Invoice[]) => {
    return flattenItems(invoices).length
}

const countPersonalised = (invoices: Invoice[]) => {
    return invoices.flatMap(invoice => {
        return invoice.items.filter(item => item.personalisation)
    }).length
}

const countBrassPlateFronts = (invoices: Invoice[]) => {
    return invoices.flatMap(invoice =>
        invoice.items.filter(item =>
            item.personalisation?.some(
                personalisation => personalisation.position === 'Brass Plate Front'
            )
        )
    ).length
}

export const generateSummary = (invoices: Invoice[]) => {
    return {
        orders : countOrders(invoices),
        items : countItems(invoices),
        international : countInternationals(invoices),
        dpd : countDPD(invoices),
        personalised : countPersonalised(invoices),
        giftWrap : countGiftWrap(invoices), 
        collections: countCollections(invoices),
        brassPlateFonts : countBrassPlateFronts(invoices)
    }
}
