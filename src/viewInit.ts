import { ViewFunction } from "./model"
import { parseInvoices } from "./utils"
import { createPrintPdf } from './createPrintPdf'
import { sortInvoices } from './sorting'
import { generateBrassPlateJSON } from './brassPlates'
import { generateSummary } from "./summary"
import { LoadedFile } from "./types"
import { generateExtracts } from "./extracts"
import { downloadTextFile, formatExtracts } from "./formatExtract"

const getFileHash = async (file: File): Promise<string> => {
    const contents = await file.arrayBuffer()
    const hash = await crypto.subtle.digest('SHA-256', contents)

    return Array.from(new Uint8Array(hash))
        .map(byte => byte.toString(16).padStart(2, '0'))
        .join('')
}

export const viewInit: ViewFunction = (getModel, dispatch) => {

    const pdfPicker = document.getElementById('pdfPicker') as HTMLInputElement

    pdfPicker.addEventListener('change', async () => {
        const files = Array.from(pdfPicker.files ?? [])

        for (const file of files) {
            const model = getModel()

            const newLoadedFile: LoadedFile = {
                file,
                hash: await getFileHash(file)
            }

            if (model.loadedFiles.some(loadedFile => loadedFile.hash === newLoadedFile.hash)) {
                console.log(`${file.name} has already been loaded`)
                continue
            }

            const timestamps = [
                ...model.loadedFiles.map(loadedFile => loadedFile.file.lastModified),
                file.lastModified
            ]

            const earliest = Math.min(...timestamps)
            const latest = Math.max(...timestamps)

            const oneHour = 60 * 60 * 1000

            if (latest - earliest > oneHour) {
                dispatch({
                    type: 'warning added',
                    warning: {
                        type: 'file date range',
                        message: 'Loaded file timestamps span more than one hour.'
                    }
                })
            }

            console.log(`Processing: ${file.name}`)

            const invoices = await parseInvoices(newLoadedFile, warning => {
                dispatch({
                    type: 'warning added',
                    warning
                })
            })

            dispatch({
                type: 'file loaded',
                file: newLoadedFile,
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
                    <p>Please wait.</p>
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
                model.loadedFiles.map(loadedFile => loadedFile.file)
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

    const extractorButtor = document.getElementById('extractorButton')!

    extractorButtor.addEventListener('click', () => {
        const model = getModel()
        const extracts = generateExtracts(model.invoiceList)
        const formattedText = formatExtracts(extracts)

        downloadTextFile(formattedText, 'extracts.txt')
    })
}