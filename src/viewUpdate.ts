import { ViewFunction } from "./model"

export const viewUpdate: ViewFunction = (getModel, dispatch) => {
    const pre = document.getElementById('pre')!
    pre.textContent = JSON.stringify(getModel(), null, 2)
}