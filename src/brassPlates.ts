import { Invoice } from './types'

export const generateBrassPlateJSON = (invoices: Invoice[]): string => {
    const brassPlateList = invoices.flatMap(invoice =>
        invoice.items.flatMap(item =>
            (item.personalisation ?? [])
                .filter(p => p.position === 'Brass Plate Front')
                .map(p => ({
                    text: p.text,
                    font: p.font
                }))
        )
    )

    return JSON.stringify(brassPlateList, null, 2)
}
