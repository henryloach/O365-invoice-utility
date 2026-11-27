import { ViewFunction } from "./model"
import { ExtractedPage, extractPdfText, getInvoicePagesItems, groupInvoicePages } from "./utils"

export const viewInit: ViewFunction = (model, dispatch) => {

    const pdfPicker = document.getElementById('pdfPicker') as HTMLInputElement

    pdfPicker.addEventListener('change', async () => {
        const files = Array.from(pdfPicker.files ?? [])

        for (const file of files) {
            console.log(`Processing: ${file.name}`)

            const pages = await extractPdfText(file)
            const invoicePages = groupInvoicePages(pages)
            const invoiceItems = getInvoicePagesItems(invoicePages)

            console.log('invoiceItems', invoiceItems)

            dispatch({
                type: 'file loaded',
                file,
                pages
            })
        }

        pdfPicker.value = ''
    })
}