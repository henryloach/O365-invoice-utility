export type Invoice = {
    store : 'Farrar & Tanner' | 'Swiss' | 'Gerber' | 'Buck' | 'Multi-Tool'
    orderId : string
    date : string
    time : string
    shipping : International | Domestic | Collection
    items : Item[]
    sourceFileDetails : SourceFileDetails
}

export type Item = {
    sku : string
    name : string
    location : string
    quantity : number
    personalisation? : PersonalisationDetails[]
    giftWrap? : 'red ribbon' | 'blue ribbon'
    giftCard : boolean
}

export type PersonalisationDetails = {
    type : 'engraving' | 'embossing' | 'printing' | 'embroidery'
    position : string
    text : string
    font? : Font
}

export type Warning = {
    type: 'duplicate file' | 'file date range' | 'personalisation parse' | 'malformed SKU'
    message: string
}

export type LoadedFile = {
    file: File
    hash: string
}

export type Font = 'serif' | 'sans serif' | 'script' | 'classic script' | 'handwritten' | 'italic'

export type International = 'Globale' | 'Asendia' | 'DHLExpress'
export type Domestic = 'DPD' | 'RM48' | 'RM24'
export type Collection = 'Collection'

export type SourceFileDetails = {
    sourceFile: LoadedFile
    inputFilePageRange: [number, number]
}

export type Warehouse = 'W1' | 'W2'

export type PersonalisationLists = {
    engravings: string[]
    prints: string[]
    embroideries: string[]
    embossings: string[]
}

export type Extracts = Partial<
    Record<Warehouse, Partial<Record<Invoice['store'], PersonalisationLists>>>
>