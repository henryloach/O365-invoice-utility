import { Extracts } from './types'

export const formatExtracts = (extracts: Extracts): string => {
    const lines: string[] = []

    for (const [warehouse, stores] of Object.entries(extracts)) {
        if (!stores) continue

        const warehouseLines: string[] = []

        for (const [store, lists] of Object.entries(stores)) {
            if (!lists) continue

            const storeLines: string[] = []

            for (const [type, texts] of Object.entries(lists)) {
                if (texts.length === 0) continue

                storeLines.push(`    ${type}:`)
                texts.forEach(text => storeLines.push(`      ${text}`))
            }

            if (storeLines.length === 0) continue

            warehouseLines.push(`  ${store}:`)
            warehouseLines.push(...storeLines)
        }

        if (warehouseLines.length === 0) continue

        lines.push(`${warehouse}:`)
        lines.push(...warehouseLines)
    }

    return lines.join('\n')
}

export const downloadTextFile = (text: string, filename: string): void => {
    const blob = new Blob([text], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')
    link.href = url
    link.download = filename

    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    URL.revokeObjectURL(url)
}