import { DispatchFunction, Model, UpdateFunction, ViewFunction } from "./model"

export type GetModelFunction = () => Model

export const app = (
    model: Model,
    viewInit: ViewFunction,
    viewUpdate: ViewFunction,
    update: UpdateFunction,
    rootNode: HTMLElement
) => {

    const getModel: GetModelFunction = () => model

    const dispatch: DispatchFunction = (message) => {
        model = update(model, message)
        viewUpdate(getModel, dispatch)
    }

    viewInit(getModel, dispatch)
}