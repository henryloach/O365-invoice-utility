import { ViewFunction } from "./model"
import { extractPdfText } from "./test"

export const viewInit: ViewFunction = (model, dispatch) => {

    const pdfPicker = document.getElementById('pdfPicker') as HTMLInputElement

    pdfPicker.addEventListener('change', async () => {
        const files = pdfPicker.files;

        if (!files) return

        for (const file of files) {
            console.log(`Processing: ${file.name}`)
            await extractPdfText(file)
        }
    })
}