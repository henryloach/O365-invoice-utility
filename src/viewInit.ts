import { ViewFunction } from "./model"
import { extractPdfText } from "./utils"

export const viewInit: ViewFunction = (model, dispatch) => {

    const pdfPicker = document.getElementById('pdfPicker') as HTMLInputElement

    pdfPicker.addEventListener('change', async () => {
        const files = Array.from(pdfPicker.files ?? [])

        for (const file of files) {
            console.log(`Processing: ${file.name}`)

            const pages = await extractPdfText(file)

            dispatch({
                type: 'file loaded',
                file,
                pages
            })
        }

        pdfPicker.value = ''
    })
}