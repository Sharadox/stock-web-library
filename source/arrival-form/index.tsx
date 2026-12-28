"use client";
import { useId, useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { NumberField } from "@sharadox/interface-web-library/number-field";
import { Select } from "@sharadox/interface-web-library/select";
import { QrCodeScanner } from "@sharadox/qr-code-web-library/qr-code-scanner";
import {
  formatQuantity,
  numberLocale,
  numberWords,
  scannerWords,
  STOCK_WORDS,
  say,
  unitSuffix,
} from "@sharadox/stock-web-library/stock-words";
import styles from "./index.module.scss";
import type { ArrivalFormProperties } from "@sharadox/stock-web-library/arrival-form/type";
import type { SupplierOrderLine } from "@sharadox/stock-web-library/stock/type";

/** How much a line still waits for. */
const waiting = (line: SupplierOrderLine) => Math.round((line.quantity - line.arrivedQuantity) * 1000) / 1000;

/**
 * Records what arrived: which line, how much (what it still waits for unless changed), and the location it was put
 * in, chosen or scanned from its QR label with the phone's camera (or its code typed). Made for the phone first.
 *
 * @example
 * <ArrivalForm locale="en" lines={order.lines} stockItems={names} locations={locations} onSubmit={record} onCancel={close} />
 */
export function ArrivalForm({
  locale,
  lines,
  stockItems,
  locations,
  warehouseName = (identifier) => identifier,
  onSubmit,
  onCancel,
  pending = false,
  error = null,
}: ArrivalFormProperties) {
  const open = lines.filter((line) => waiting(line) > 0);
  const [lineId, setLineId] = useState(open[0]?.id ?? "");
  const line = open.find(({ id }) => id === lineId);
  const item = stockItems.find(({ id }) => id === line?.stockItemId);
  const [quantity, setQuantity] = useState<number | null>(line ? waiting(line) : null);
  const [locationId, setLocationId] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState<string | null>(null);
  const formId = useId();

  if (!line) return <p className={styles.none}>{say(STOCK_WORDS.arrival.nothingWaiting, locale)}</p>;
  const name = (stockItemId: string) => stockItems.find(({ id }) => id === stockItemId)?.name ?? stockItemId;
  return (
    <div className={styles.form}>
      <form
        id={formId}
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (quantity === null || !locationId) return;
          onSubmit({ supplierOrderLineId: line.id, quantity, storageLocationId: locationId });
        }}
      >
        <Select
          label={say(STOCK_WORDS.arrival.line, locale)}
          value={lineId}
          onChange={(value) => {
            setLineId(value);
            setQuantity(waiting(open.find(({ id }) => id === value)!));
          }}
          options={open.map((option) => ({
            value: option.id,
            label: `${name(option.stockItemId)} · ${formatQuantity(waiting(option), stockItems.find(({ id }) => id === option.stockItemId)?.unit ?? "piece", locale)} ${say(STOCK_WORDS.arrival.waiting, locale)}`,
          }))}
        />
        <NumberField
          label={say(STOCK_WORDS.location.quantity, locale)}
          words={numberWords(locale)}
          locale={numberLocale(locale)}
          value={quantity}
          onChange={setQuantity}
          min={0.001}
          max={waiting(line)}
          decimals={3}
          suffix={item && unitSuffix(item.unit)}
          disabled={pending}
          error={error}
        />
        <Select
          label={say(STOCK_WORDS.arrival.location, locale)}
          value={locationId}
          onChange={setLocationId}
          placeholder={say(STOCK_WORDS.arrival.location, locale)}
          options={locations.map((location) => ({
            value: location.id,
            label: `${warehouseName(location.warehouseIdentifier)} · ${location.code}`,
          }))}
        />
      </form>
      {scanning ? (
        <QrCodeScanner
          words={scannerWords(locale)}
          onRead={(text) => {
            setScanning(false);
            const found = locations.find(({ labelCode }) => text === labelCode || text.endsWith(`/${labelCode}`));
            if (found) setLocationId(found.id);
            setScanned(say(found ? STOCK_WORDS.arrival.scanned : STOCK_WORDS.arrival.unknownLabel, locale));
          }}
        />
      ) : (
        <Button type="button" look="secondary" icon="qr-code" onClick={() => setScanning(true)}>
          {say(STOCK_WORDS.arrival.scan, locale)}
        </Button>
      )}
      {scanned && (
        <p className={styles.scanned} role="status">
          {scanned}
        </p>
      )}
      <div className={styles.buttons}>
        <Button type="button" look="plain" onClick={onCancel}>
          {say(STOCK_WORDS.common.cancel, locale)}
        </Button>
        <Button
          type="submit"
          form={formId}
          look="primary"
          disabled={quantity === null || !locationId}
          pending={pending}
          pendingLabel={say(STOCK_WORDS.common.saving, locale)}
        >
          {say(STOCK_WORDS.arrival.record, locale)}
        </Button>
      </div>
    </div>
  );
}
