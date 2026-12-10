import { Model } from "./model"

type Warning = {
    type : 'malformedSKU' | 'missingEngraving' | 'timestamp'
    severity : number
    message : string
}

export const generateWarnings = (model: Model): Warning[]  => {

    let warnings: Warning[] = []

    const timestamps = model.loadedFiles.map(loadedFile => loadedFile.file.lastModified)
               
    const earliest = Math.min(...timestamps)
    const latest = Math.max(...timestamps)

    const oneHour = 60 * 60 * 1000

    if (latest - earliest > oneHour) {
        warnings = [ {type: 'timestamp', severity: 0, message: 'Loaded file timestamps are more than one hour apart'}, ...warnings ]
    }
                    
    const missingEngravings = model.invoiceList.flatMap(invoice =>
        invoice.items
            .filter(item =>
                item.personalisation?.some(p => p.text.trim() === '') ||
                item.personalisation?.length === 0
            )
            .map(_ => ({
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