export type Lang = 'ua' | 'en'
export type Localized = Record<Lang, string>
export interface Dict { [key: string]: string | Dict }
