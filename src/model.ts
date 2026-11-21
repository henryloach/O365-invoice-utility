import { Invoice } from "./types"

export type Model = {
    invoiceList : Invoice[]
}

export const initModel: Model = {
    invoiceList : []
}

export type Message = 'foo'

export type ViewFunction = (model: Model, dispatch: DispatchFunction) => void
export type UpdateFunction = (model: Model, message: Message) => Model
export type DispatchFunction = (message: Message) => void
