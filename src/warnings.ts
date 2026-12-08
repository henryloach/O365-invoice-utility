import { Model } from "./model"

type Warning = {
    type : 'malformedSKU' | 'missingEngraving'
    severity : number
    message : string
}

export const generateWarnings = (model: Model): Warning[]  => {

    let warnings: Warning[] = []

    const missingEngravings = model.invoiceList.flatMap(invoice =>
        invoice.items
            .filter(item =>
                item.personalisation?.some(p => p.text.trim() === '') ||
                item.personalisation?.length === 0
            )
            .map(item => ({
                type: 'missingEngraving' as const,
                severity: 1,
                message: `Failed to parse engraving text for invoice ID ${invoice.orderId}`
            }))
    )

    const malformedSKUs = model.invoiceList.flatMap(invoice =>
        invoice.items
            .filter(item => item.name === '')
            .map(item => ({
                type: 'malformedSKU' as const,
                severity: 2,
                message: `Malformed SKU ${item.sku} for invoice ID ${invoice.orderId}`
            }))
    )

    warnings = [ ...warnings, ...missingEngravings, ...malformedSKUs ]
    return warnings
}