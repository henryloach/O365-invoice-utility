import { ViewFunction } from "./model"
import { parseInvoices } from "./utils"

export const viewInit: ViewFunction = (model, dispatch) => {

    const pdfPicker = document.getElementById('pdfPicker') as HTMLInputElement

    pdfPicker.addEventListener('change', async () => {
        const files = Array.from(pdfPicker.files ?? [])

        for (const file of files) {
            console.log(`Processing: ${file.name}`)

            const invoices = await parseInvoices(file)

            dispatch({
                type: 'file loaded',
                file,
                invoices
            })
            // console.log('loaded', model.loadedFiles.map(file => file.name))
        }

        pdfPicker.value = ''
    })
}