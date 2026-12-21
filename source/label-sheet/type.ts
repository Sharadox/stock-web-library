import type { StockLocale } from "@sharadox/stock-web-library/stock-words/type";

/** One label: the address its QR code holds, its big title (a location's code, a job's number), and smaller words. */
export interface SheetLabel {
  key: string;
  /** What the QR code holds (`https://platform.example.com/s/7K3M9QXZ`). */
  address: string;
  /** The big words (`F-03`). */
  title: string;
  /** The words under it (the warehouse's name, the client's surname). */
  subtitle?: string;
  /** The short code to type when the camera can't read it (`7K3M9QXZ`). */
  code?: string;
}

export interface LabelSheetProperties {
  locale: StockLocale;
  labels: readonly SheetLabel[];
  /** The sheet's heading on screen ("Labels · Workshop"); not printed. */
  title?: string;
}
