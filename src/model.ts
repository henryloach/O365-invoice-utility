import { Invoice } from "./types"
import { ExtractedPage } from "./utils"


export type Model = {
    invoiceList : ExtractedPage[]
    loadedFiles : File[]
}

export const initModel: Model = {
    invoiceList : [],
    loadedFiles : []
}

export type Message =
    | { type: 'file loaded', file: File, pages: ExtractedPage[] }

export type ViewFunction = (model: Model, dispatch: DispatchFunction) => void
export type UpdateFunction = (model: Model, message: Message) => Model
export type DispatchFunction = (message: Message) => void
