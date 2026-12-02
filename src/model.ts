import { Invoice } from "./types"
import { SortProperty } from "./sorting"

export type Model = {
    invoiceList : Invoice[]
    loadedFiles : File[]
    sortOrder : SortProperty[]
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
        'sku']
}

export type Message =
    | { type: 'file loaded', file: File, invoices: Invoice[] }
    | { type: 'sort order changed', sortOrder: SortProperty[] }

export type ViewFunction = (getModel: GetModelFunction, dispatch: DispatchFunction) => void
export type UpdateFunction = (model: Model, message: Message) => Model
export type DispatchFunction = (message: Message) => void
export type GetModelFunction = () => Model
