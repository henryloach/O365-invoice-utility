import { Invoice, LoadedFile, Warning } from "./types"
import { SortProperty } from "./sorting"

export type Model = {
    invoiceList : Invoice[]
    loadedFiles : LoadedFile[]
    sortOrder : SortProperty[]
    warnings : Warning[]
}

export const initModel: Model = {
    invoiceList : [],
    loadedFiles : [],
    sortOrder : [
        'shippingGroup',
        'warehouse',
        'store',
        'floor',
        'giftOptions',
        'personalisation',
        'shipping',
        'location',
        'sku'],
    warnings : []
}

export type Message =
    | { type: 'file loaded', file: LoadedFile, invoices: Invoice[] }
    | { type: 'sort order changed', sortOrder: SortProperty[] }
    | { type: 'warning added', warning: Warning }
    | { type: 'remove file', file: LoadedFile}

export type ViewFunction = (getModel: GetModelFunction, dispatch: DispatchFunction) => void
export type UpdateFunction = (model: Model, message: Message) => Model
export type DispatchFunction = (message: Message) => void
export type GetModelFunction = () => Model
