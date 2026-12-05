import { DispatchFunction, ViewFunction} from "./model"
import { moveSortProperty, sortInvoices, SortProperty } from "./sorting"
import { LoadedFile, Warning } from "./types"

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

const renderLoadedFileList = (loadedFileList: LoadedFile[]) => {
    const list = document.getElementById('loadedFileList')!

    list.replaceChildren()

    loadedFileList.forEach(loadedFile => {
        const item = document.createElement('li')
        const fileName = loadedFile.file.name
        item.append(fileName)
        list.append(item)
    })
}

const renderWarningsList = (warningsList: Warning[]) => {
    const list = document.getElementById('warningsList')!

    list.replaceChildren()

    if ( warningsList.length == 0 ) {
        list.append('No Warnings')
    }

    warningsList.forEach(warning => {
        const item = document.createElement('li')
        const warningType = warning.type
        const warningMessge = warning.message
        item.append(`Warning Type: ${warningType} - Message: ${warningMessge}`)
        list.append(item)
    })
}

export const viewUpdate: ViewFunction = (getModel, dispatch) => {
    const model = getModel()

    renderLoadedFileList(model.loadedFiles)
    renderSortOrder(model.sortOrder, dispatch)
    renderLoadedFileList(model.loadedFiles)
    renderWarningsList(model.warnings)

    const pre = document.getElementById('pre')!

    pre.textContent = JSON.stringify({
        ...model,
        invoiceList: sortInvoices(model.invoiceList, model.sortOrder)
    }, null, 2)
}