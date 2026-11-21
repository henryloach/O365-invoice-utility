import { UpdateFunction } from "./model"

export const update: UpdateFunction = (model, message) => {
    switch (message.type) {
        case 'file loaded':
            return {
                ...model,
                invoiceList: [
                    ...model.invoiceList,
                    ...message.pages
                ]
                ,loadedFiles: [
                    ...model.loadedFiles,
                    message.file
                ]
            }
    }
}