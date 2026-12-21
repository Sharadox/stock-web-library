"use client";
import { useMemo, useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { Card } from "@sharadox/interface-web-library/card";
import { Dialog } from "@sharadox/interface-web-library/dialog";
import { EmptyState } from "@sharadox/interface-web-library/empty-state";
import { NumberField } from "@sharadox/interface-web-library/number-field";
import { Select } from "@sharadox/interface-web-library/select";
import { useScreenAction } from "@sharadox/interface-web-library/screen-action";
import {
  explainStockRefusal,
  formatQuantity,
  numberLocale,
  numberWords,
  STOCK_WORDS,
  say,
  unitSuffix,
} from "@sharadox/stock-web-library/stock-words";
import styles from "./index.module.scss";
import type { StorageLocationCardProperties } from "@sharadox/stock-web-library/storage-location-card/type";
import type { StockPlace, StorageLocationStock } from "@sharadox/stock-web-library/stock/type";

type Here = StorageLocationStock["items"][number];

/**
 * A storage location's page, opened from its QR label: the warehouse and code, what is there and how much, and Move
 * Here (which item, from which location, how much), shown at once with a loader until the server answers and taken
 * back if refused. The application's own pieces about the location go below it as children.
 *
 * @example
 * <StorageLocationCard locale="en" location={location} stockItems={items} onTransfer={transfer} />
 */
export function StorageLocationCard({
  locale,
  location,
  stockItems,
  warehouseName = (identifier) => identifier,
  onTransfer,
  children,
}: StorageLocationCardProperties) {
  const words = useMemo(
    () => ({
      done: say(STOCK_WORDS.location.moved, locale),
      failed: say(STOCK_WORDS.common.failed, locale),
      explain: (refusal: { reason: string }) => explainStockRefusal(refusal, locale),
    }),
    [locale],
  );
  const run = useScreenAction(words);
  const [moved, setMoved] = useState<{ items: Here[]; pending: boolean } | null>(null);
  const [open, setOpen] = useState(false);
  const [itemId, setItemId] = useState("");
  const [fromId, setFromId] = useState("");
  const [quantity, setQuantity] = useState<number | null>(null);

  const items = moved?.items ?? location.items;
  // What can come here: items with stock somewhere else.
  const elsewhere = (place: StockPlace) => place.storageLocationId !== location.id && place.quantity > 0;
  const movable = (stockItems ?? []).filter((item) => item.level.places.some(elsewhere));
  const item = movable.find(({ id }) => id === itemId);
  const sources = item?.level.places.filter(elsewhere) ?? [];
  const source = sources.find(({ storageLocationId }) => storageLocationId === fromId);

  const move = async () => {
    setOpen(false);
    const transfer = {
      stockItemId: item!.id,
      fromStorageLocationId: source!.storageLocationId,
      toStorageLocationId: location.id,
      quantity: quantity!,
    };
    const known = items.find(({ stockItemId }) => stockItemId === item!.id);
    const after = known
      ? items.map((here) => (here === known ? { ...here, quantity: here.quantity + quantity! } : here))
      : [...items, { stockItemId: item!.id, name: item!.name, sku: item!.sku, unit: item!.unit, quantity: quantity! }];
    setMoved({ items: after, pending: true });
    const done = await run(() => onTransfer!(transfer));
    setMoved(done ? { items: after, pending: false } : null);
    setItemId("");
  };

  return (
    <div className={styles.page}>
      <Card
        title={`${warehouseName(location.warehouseIdentifier)} · ${location.code}`}
        description={location.labelCode}
        action={
          onTransfer &&
          stockItems && (
            <Button look="primary" icon="arrow-down" disabled={moved?.pending} onClick={() => setOpen(true)}>
              {say(STOCK_WORDS.location.moveHere, locale)}
            </Button>
          )
        }
      >
        <h3 className={styles.heading}>{say(STOCK_WORDS.location.here, locale)}</h3>
        {items.length === 0 ? (
          <EmptyState
            compact
            icon="package"
            title={say(STOCK_WORDS.location.empty, locale)}
            description={say(STOCK_WORDS.location.emptyText, locale)}
          />
        ) : (
          <ul className={styles.items} aria-busy={moved?.pending || undefined}>
            {items.map((here) => (
              <li key={here.stockItemId} className={moved?.pending ? `${styles.item} ${styles.pending}` : styles.item}>
                <span className={styles.name}>
                  <strong>{here.name}</strong>
                  <small>{here.sku}</small>
                </span>
                <strong className={styles.quantity}>{formatQuantity(here.quantity, here.unit, locale)}</strong>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {children}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`${say(STOCK_WORDS.location.moveHere, locale)} · ${location.code}`}
        closeLabel={say(STOCK_WORDS.common.close, locale)}
      >
        {movable.length === 0 ? (
          <p className={styles.none}>{say(STOCK_WORDS.location.nothingElsewhere, locale)}</p>
        ) : (
          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault();
              if (item && source && quantity !== null) void move();
            }}
          >
            <Select
              label={say(STOCK_WORDS.location.item, locale)}
              placeholder={say(STOCK_WORDS.location.item, locale)}
              value={itemId}
              onChange={(value) => {
                setItemId(value);
                setFromId("");
                setQuantity(null);
              }}
              options={movable.map((option) => ({ value: option.id, label: `${option.name} · ${option.sku}` }))}
            />
            <Select
              label={say(STOCK_WORDS.location.from, locale)}
              placeholder={say(STOCK_WORDS.location.from, locale)}
              value={fromId}
              disabled={!item}
              onChange={(value) => {
                setFromId(value);
                setQuantity(sources.find(({ storageLocationId }) => storageLocationId === value)!.quantity);
              }}
              options={sources.map((place) => ({
                value: place.storageLocationId,
                label: `${warehouseName(place.warehouseIdentifier)} · ${place.code} · ${formatQuantity(place.quantity, item!.unit, locale)}`,
              }))}
            />
            <NumberField
              label={say(STOCK_WORDS.location.quantity, locale)}
              words={numberWords(locale)}
              locale={numberLocale(locale)}
              value={quantity}
              onChange={setQuantity}
              disabled={!source}
              min={0.001}
              max={source?.quantity}
              decimals={3}
              suffix={item && unitSuffix(item.unit)}
            />
            <div className={styles.buttons}>
              <Button type="button" look="plain" onClick={() => setOpen(false)}>
                {say(STOCK_WORDS.common.cancel, locale)}
              </Button>
              <Button type="submit" look="primary" disabled={!source || quantity === null}>
                {say(STOCK_WORDS.location.moveHere, locale)}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
