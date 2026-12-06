import { Invoice, Extracts, Warehouse, PersonalisationDetails, Item } from './types'

export const generateExtracts = (invoices: Invoice[]): Extracts => {
    const extracts: Extracts = {}

    const personalisationTypes = {
        engraving: 'engravings',
        printing: 'prints',
        embroidery: 'embroideries',
        embossing: 'embossings'
    } as const

    const itemsWithStore = invoices.flatMap(invoice =>
        invoice.items.map(item => ({
            item,
            store: invoice.store
        }))
    )

    for (const { item, store } of itemsWithStore) {
        const warehouse: Warehouse | undefined =
            item.location.startsWith('W1') ? 'W1' :
            item.location.startsWith('W2') ? 'W2' :
            undefined

        if (!warehouse) continue

        // Create the warehouse if it doesn't exist
        extracts[warehouse] ??= {}

        // Create the store if it doesn't exist
        extracts[warehouse]![store] ??= {
            engravings: [],
            prints: [],
            embroideries: [],
            embossings: []
        }

        const storeExtracts = extracts[warehouse]![store]!

        for (const personalisation of item.personalisation ?? []) {
            const listName = personalisationTypes[personalisation.type]
            storeExtracts[listName].push(personalisation.text)
        }
    }

    // Sort every list alphabetically
    for (const warehouse of Object.values(extracts)) {
        for (const store of Object.values(warehouse)) {
            if (!store) continue

            for (const list of Object.values(store)) {
                list.sort((a, b) => a.localeCompare(b))
            }
        }
    }

    return extracts
}

export const extractPersonalisationByType = (
    items: Item[],
    type: PersonalisationDetails['type']
): string[] => {
    return items
        .flatMap(item => item.personalisation ?? [])
        .filter(personalisation => personalisation.type === type)
        .map(personalisation => personalisation.text)
        .sort((a, b) => a.localeCompare(b))
}