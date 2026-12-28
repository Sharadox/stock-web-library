"use client";
import { Button } from "@sharadox/interface-web-library/button";
import { QrCode } from "@sharadox/qr-code-web-library/qr-code";
import { STOCK_WORDS, say } from "@sharadox/stock-web-library/stock-words";
import styles from "./index.module.scss";
import type { LabelSheetProperties, SheetLabel } from "@sharadox/stock-web-library/label-sheet/type";

/** How many labels an A4 sheet holds: 3 across, 8 down, 70 × 37 mm each. */
export const LABELS_PER_SHEET = 24;

/**
 * QR labels on A4 sheets of 24 (3 × 8, 70 × 37 mm, the common label sheets; any printer), each with its QR code, its
 * big title, the words under it and the short code to type: storage locations' labels (or a job's items'), printed
 * from the page with Print, which is not printed itself. On screen each sheet shows as a page.
 *
 * @example
 * <LabelSheet locale="en" title="Labels · Workshop" labels={labels.map((label) => ({ key: label.labelCode, address: label.address, title: label.code, subtitle: "Workshop", code: label.labelCode }))} />
 */
export function LabelSheet({ locale, labels, title }: LabelSheetProperties) {
  const sheets: SheetLabel[][] = [];
  for (let start = 0; start < labels.length; start += LABELS_PER_SHEET)
    sheets.push(labels.slice(start, start + LABELS_PER_SHEET));
  return (
    <div className={styles.labels}>
      <div className={styles.bar}>
        {title && <h2>{title}</h2>}
        <Button look="primary" icon="qr-code" onClick={() => window.print()} disabled={labels.length === 0}>
          {say(STOCK_WORDS.label.print, locale)}
        </Button>
      </div>
      {sheets.map((sheet, index) => (
        <section
          key={index}
          className={styles.sheet}
          aria-label={`${say(STOCK_WORDS.label.sheet, locale)} ${index + 1}`}
        >
          {sheet.map((label) => (
            <div key={label.key} className={styles.label}>
              <QrCode value={label.address} label={label.title} className={styles.code} />
              <div className={styles.words}>
                <strong>{label.title}</strong>
                {label.subtitle && <span>{label.subtitle}</span>}
                {label.code && <small>{label.code}</small>}
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
