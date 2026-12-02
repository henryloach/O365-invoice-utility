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
    }
}