import { Invoice } from "./types"

export type Model = {
    invoiceList : Invoice[]
    loadedFiles : File[]
}

export const initModel: Model = {
    invoiceList : [],
    loadedFiles : []
}

export type Message =
    | { type: 'file loaded', file: File, invoices: Invoice[] }

export type ViewFunction = (getModel: GetModelFunction, dispatch: DispatchFunction) => void
export type UpdateFunction = (model: Model, message: Message) => Model
export type DispatchFunction = (message: Message) => void
export type GetModelFunction = () => Model
