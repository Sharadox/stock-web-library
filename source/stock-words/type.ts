/** The languages the stock screens speak. */
export type StockLocale = "en" | "pt";

/** One text in every language of the screens. */
export type StockText = Record<StockLocale, string>;
