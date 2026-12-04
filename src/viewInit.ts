import { ViewFunction } from "./model"
import { parseInvoices } from "./utils"
import { createPrintPdf } from './createPrintPdf'
import { sortInvoices } from './sorting'
import { generateBrassPlateJSON } from './brassPlates'
import { generateSummary } from "./summary"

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

    ///


    const printButton = document.getElementById('printButton')!

    printButton.addEventListener('click', async () => {
        const model = getModel()

        // Open a tab immediately to avoid popup blockers.
        const printWindow = window.open('', '_blank')
        
        if (!printWindow) {
            alert('Please allow popups to print invoices.')
            return
        }

        printWindow.document.write(`
            <html>
                <body style="font-family: sans-serif; padding: 30px">
                    <h2>Preparing invoices...</h2>
                    <p>Please wait while your print document is generated.</p>
                </body>
            </html>
        `)

        try {
            const sortedInvoices = sortInvoices(
                model.invoiceList,
                model.sortOrder
            )

            const blob = await createPrintPdf(
                sortedInvoices,
                model.loadedFiles
            )

            const url = URL.createObjectURL(blob)
            printWindow.location.href = url

        } catch (error) {
            printWindow.close()
            console.error('Could not create print PDF:', error)
        }
    })

    const brassPlateButton = document.getElementById('brassPlateButton')!

    brassPlateButton.addEventListener('click', () => {
        console.log('Generating Brass Plate JSON...')
        const model = getModel()

        const brassPlateJSON = generateBrassPlateJSON(model.invoiceList)

        const jsonBlob = new Blob([brassPlateJSON], {
            type: 'application/json'
        })

        const url = URL.createObjectURL(jsonBlob)

        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = 'BrassPlateList.json'

        anchor.click()

        URL.revokeObjectURL(url)
    })

    const summaryButton = document.getElementById('summaryButton')!

    summaryButton.addEventListener('click', () => {
        const model = getModel()
        console.log(generateSummary(model.invoiceList))
    })
}