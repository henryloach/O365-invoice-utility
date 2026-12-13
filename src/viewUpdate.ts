import { DispatchFunction, ViewFunction, Model } from "./model"
import { moveSortProperty, sortInvoices, SortProperty } from "./sorting"
import { generateSummary } from "./summary"
import { LoadedFile } from "./types"
import { generateWarnings } from './warnings'

const sortPropertyNames: Record<SortProperty, string> = {
    shippingGroup: 'Shipping Group',
    warehouse: 'Warehouse',
    giftOptions: 'Gift Options',
    sku: 'SKU',
    personalisation: 'Personalisation',
    shipping: 'Shipping',
    store: 'Store',
    floor: 'Floor',
    location: 'Location'
}

const renderSortOrder = (
        sortOrder: SortProperty[],
        dispatch: DispatchFunction
    ) => {
        const list = document.getElementById('sortOrderList')!

        list.replaceChildren()

        sortOrder.forEach((property, index) => {
            const item = document.createElement('li')
            const label = document.createElement('span')
            label.textContent = sortPropertyNames[property]

            const upButton = document.createElement('button')
            upButton.textContent = '↑'
            upButton.disabled = index === 0

            upButton.addEventListener('click', () => {
                dispatch({
                    type: 'sort order changed',
                    sortOrder: moveSortProperty(sortOrder, index, -1)
                })
            })

            const downButton = document.createElement('button')
            downButton.textContent = '↓'
            downButton.disabled = index === sortOrder.length - 1

            downButton.addEventListener('click', () => {
                dispatch({
                    type: 'sort order changed',
                    sortOrder: moveSortProperty(sortOrder, index, 1)
                })
            })

            item.append(upButton, downButton, label)
            list.append(item)
        })
    }

const renderLoadedFileList = (
    model: Model, 
    dispatch: DispatchFunction
) => {
    const list = document.getElementById('loadedFileList')!
    const loadedFileList = model.loadedFiles
    list.replaceChildren()

    if (loadedFileList.length == 0 ) {
        list.append('No Files')
    }

    loadedFileList.forEach(loadedFile => {
        const item = document.createElement('li')
        const fileName = loadedFile.file.name

        const removeButton = document.createElement('button')
        removeButton.textContent = 'Remove'

        removeButton.addEventListener('click', () => {
            dispatch({
                type: 'remove file',
                file: loadedFile
            })
        })

        item.append(fileName, removeButton)

        if (!model.invoiceList.some(invoice => invoice.sourceFileDetails.sourceFile.hash === loadedFile.hash)) {
            item.append('Load Error x')     
        } else {
            item.append('Load Okay (Hopefully)')
        }

        list.append(item)
    })
}

const renderWarningsList = (model: Model) => {
    let warnings = generateWarnings(model)
    warnings = warnings.filter(warning => warning.severity < 2)

    const list = document.getElementById('warningsList')!

    list.replaceChildren()

    if ( warnings.length == 0 ) {
        list.append('No Warnings')
    }

    warnings.forEach(warning => {
        const item = document.createElement('li')
        const warningType = warning.type
        const warningMessge = warning.message
        item.append(`Warning Type: ${warningType} - Message: ${warningMessge}`)
        list.append(item)
    })
}

const renderSummary = (model: Model) => {
    const summary = generateSummary(model.invoiceList)

    const pre = document.getElementById('summaryPre')!

    pre.textContent = JSON.stringify(summary, null, 2)
}

const renderModel = (model: Model) => {
    const pre = document.getElementById('modelPre')!

    pre.textContent = JSON.stringify({
        ...model,
        invoiceList: sortInvoices(model.invoiceList, model.sortOrder)
    }, null, 2)
}

export const viewUpdate: ViewFunction = (getModel, dispatch) => {
    const model = getModel()

    renderLoadedFileList(model, dispatch)
    renderSortOrder(model.sortOrder, dispatch)
    renderLoadedFileList(model, dispatch)
    renderSummary(model)
    renderModel(model)
    renderWarningsList(model)
}