import { ViewFunction } from "./model"

export const viewUpdate: ViewFunction = (model, dispatch) => {
    const pre = document.getElementById('pre')!
    pre.textContent = JSON.stringify(model, null, 2)
}