import { ViewFunction } from "./model"
import { sortInvoices } from "./sorting"

export const viewUpdate: ViewFunction = (getModel, dispatch) => {
    const model = getModel()

    const pre = document.getElementById('pre')!

    pre.textContent = JSON.stringify({
        ...model,
        invoiceList: sortInvoices(model.invoiceList, model.sortOrder)
    }, null, 2)
}