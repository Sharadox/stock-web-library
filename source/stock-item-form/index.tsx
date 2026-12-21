"use client";
import { useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { NumberField } from "@sharadox/interface-web-library/number-field";
import { Select } from "@sharadox/interface-web-library/select";
import { TextField } from "@sharadox/interface-web-library/text-field";
import { SKU_MAXIMUM_LENGTH, STOCK_ITEM_NAME_MAXIMUM_LENGTH, STOCK_UNITS } from "@sharadox/stock-web-library/stock";
import { numberLocale, numberWords, STOCK_WORDS, say, unitSuffix } from "@sharadox/stock-web-library/stock-words";
import styles from "./index.module.scss";
import type { StockItemFormProperties } from "@sharadox/stock-web-library/stock-item-form/type";
import type { StockUnit } from "@sharadox/stock-web-library/stock/type";

/**
 * The fields of a stock item: its name, SKU, unit (fixed once it has stock history, which the server refuses to
 * change) and minimum, with Cancel and Save.
 *
 * @example
 * <StockItemForm locale="en" item={item} onSubmit={save} onCancel={close} />
 */
export function StockItemForm({ locale, item, onSubmit, onCancel }: StockItemFormProperties) {
  const [unit, setUnit] = useState<StockUnit>(item?.unit ?? "meter");
  const [minimum, setMinimum] = useState<number | null>(item?.minimum ?? null);
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        onSubmit({ name: String(data.get("name")).trim(), sku: String(data.get("sku")).trim(), unit, minimum });
      }}
    >
      <TextField
        label={say(STOCK_WORDS.item.name, locale)}
        name="name"
        defaultValue={item?.name}
        required
        maxLength={STOCK_ITEM_NAME_MAXIMUM_LENGTH}
      />
      <TextField
        label={say(STOCK_WORDS.item.sku, locale)}
        name="sku"
        defaultValue={item?.sku}
        required
        maxLength={SKU_MAXIMUM_LENGTH}
      />
      <Select
        label={say(STOCK_WORDS.item.unit, locale)}
        value={unit}
        onChange={(value) => setUnit(value as StockUnit)}
        options={STOCK_UNITS.map((value) => ({ value, label: say(STOCK_WORDS.unit[value], locale) }))}
      />
      <NumberField
        label={say(STOCK_WORDS.item.minimum, locale)}
        words={numberWords(locale)}
        locale={numberLocale(locale)}
        value={minimum}
        onChange={setMinimum}
        min={0.001}
        step={1}
        decimals={3}
        suffix={unitSuffix(unit)}
        hint={say(STOCK_WORDS.item.minimumHint, locale)}
      />
      <div className={styles.buttons}>
        <Button type="button" look="plain" onClick={onCancel}>
          {say(STOCK_WORDS.common.cancel, locale)}
        </Button>
        <Button type="submit" look="primary">
          {say(STOCK_WORDS.common.save, locale)}
        </Button>
      </div>
    </form>
  );
}
