import { ViewFunction } from "./model"
import { parseInvoices } from "./utils"

export const viewInit: ViewFunction = (getModel, dispatch) => {

    const pdfPicker = document.getElementById('pdfPicker') as HTMLInputElement

    pdfPicker.addEventListener('change', async () => {
        const files = Array.from(pdfPicker.files ?? [])

        for (const file of files) {
            const model = getModel()

            if (model.loadedFiles.some(loadedFile => loadedFile.name === file.name)) {
                console.log(`${file.name} has already been loaded`)
                continue
            }

            console.log(`Processing: ${file.name}`)

            const invoices = await parseInvoices(file)

            dispatch({
                type: 'file loaded',
                file,
                invoices
            })
        }

        pdfPicker.value = ''
    })

    const swapButton = document.getElementById('swapSortButton')!

    swapButton.addEventListener('click', () => {
        const model = getModel()

        dispatch({
            type: 'sort order changed',
            sortOrder: [...model.sortOrder.reverse()]
        })
    })
}