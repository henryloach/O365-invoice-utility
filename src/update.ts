import { UpdateFunction } from "./model"

export const update: UpdateFunction = (model, message) => {
    switch (message.type) {
        case 'file loaded':
            return {
                ...model,
                invoiceList: [
                    ...model.invoiceList,
                    ...message.invoices
                ]
                ,loadedFiles: [
                    ...model.loadedFiles,
                    message.file
                ]
            }
        case 'sort order changed':
            return {
                ...model,
                sortOrder: message.sortOrder
            }
        case 'remove file':
            return {
                ...model,
                loadedFiles: model.loadedFiles.filter(
                    file => file.hash !== message.file.hash
                ),
                invoiceList: model.invoiceList.filter(
                    invoice =>
                        invoice.sourceFileDetails.sourceFile.hash !== message.file.hash
                )
            }
    }
}