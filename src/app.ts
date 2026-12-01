import { DispatchFunction, GetModelFunction, Model, UpdateFunction, ViewFunction } from "./model"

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
    viewUpdate(getModel, dispatch)
}