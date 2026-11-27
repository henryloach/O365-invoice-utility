export type Invoice = {
    store : 'Farrar & Tanner' | 'Swiss' | 'Gerber' | 'Buck' | 'Multi-Tool'
    orderId : string
    shipping : International | Domestic
    items : Item[]
    sourceFileDetails : SourceFileDetails
}

export type Item = {
    location : string
    quantity : number
    sku : string
    giftWrap? : 'red ribbon' | 'blue ribbon'
    giftCard : boolean
    personalisation? : PersonalisationDetails[]
}

export type PersonalisationDetails = {
    position : string
    font : Font
    text : string
}

export type Font = 'serif' | 'sans-serif' | 'script' | 'classic script' | 'handwritten' | 'italic'

export type International = 'Globale' | 'StandardTracked' | 'DHLExpress'
export type Domestic = 'DPD' | 'RM48' | 'RM24'

export type SourceFileDetails = {
    sourceFileName : string
    pageRangeStart : number
    pageRangeEnd : number
}