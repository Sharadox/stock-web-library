"use client";
import { useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { NumberField } from "@sharadox/interface-web-library/number-field";
import { Select } from "@sharadox/interface-web-library/select";
import { TextField } from "@sharadox/interface-web-library/text-field";
import {
  REFERENCE_MAXIMUM_LENGTH,
  SKU_MAXIMUM_LENGTH,
  STOCK_ITEM_NAME_MAXIMUM_LENGTH,
  STOCK_UNITS,
} from "@sharadox/stock-web-library/stock";
import {
  explainStockRefusal,
  numberLocale,
  numberWords,
  STOCK_WORDS,
  say,
  unitSuffix,
} from "@sharadox/stock-web-library/stock-words";
import styles from "./index.module.scss";
import type {
  StockItemField,
  StockItemFormProperties,
  StockItemSupplierValues,
} from "@sharadox/stock-web-library/stock-item-form/type";
import type { StockUnit } from "@sharadox/stock-web-library/stock/type";

/** A currency's symbol as the locale writes it (`€`). */
const currencySymbol = (currency: string, locale: string) =>
  new Intl.NumberFormat(locale, { style: "currency", currency })
    .formatToParts(0)
    .find((part) => part.type === "currency")!.value;

/** The field each refusal is about: the server's answer shows on it. */
const REFUSAL_FIELD: Record<string, StockItemField> = {
  "name-invalid": "name",
  "sku-invalid": "sku",
  "sku-taken": "sku",
  "quantity-invalid": "minimum",
  "reference-invalid": "reference",
  "amount-invalid": "unit-cost",
};

/**
 * The field a stock item's refusal is about (`sku-taken` → `sku`), or null when it is about none.
 *
 * @example
 * stockItemRefusalField("reference-invalid"); // "reference"
 */
export function stockItemRefusalField(reason: string): StockItemField | null {
  return REFUSAL_FIELD[reason] ?? null;
}

/**
 * The fields of a stock item: its name, SKU, unit (fixed once it has stock history, which the server refuses to
 * change) and minimum, with Cancel and Save. Given `suppliers`, also who it is bought from: Supplier (or No
 * Supplier), the Supplier's Reference and the Unit Cost, the item's first supplier's to start with; the one chosen
 * becomes its first supplier and its other suppliers' prices are kept (Save waits for a unit cost, and the field
 * says so while it is empty). While `pending` (the server answering) its fields wait and Save shows its loader; a
 * `refusal` shows on the field it is about (`stockItemRefusalField`), everything typed kept.
 *
 * @example
 * <StockItemForm locale="en" item={item} suppliers={[{ id, name: "Têxteis Lda" }]} currency="EUR" onSubmit={save} onCancel={close} />
 */
export function StockItemForm({
  locale,
  item,
  suppliers,
  currency = "EUR",
  onSubmit,
  onCancel,
  pending = false,
  refusal = null,
}: StockItemFormProperties) {
  const refused = refusal && stockItemRefusalField(refusal.reason);
  /** The refusal's words on the field it is about. */
  const errorOn = (field: StockItemField) =>
    refused === field ? { error: explainStockRefusal(refusal!, locale) } : {};
  const [unit, setUnit] = useState<StockUnit>(item?.unit ?? "meter");
  const [minimum, setMinimum] = useState<number | null>(item?.minimum ?? null);
  const [first] = item?.suppliers ?? [];
  const [supplierPartyId, setSupplierPartyId] = useState(first?.supplierPartyId ?? "");
  const [reference, setReference] = useState(first?.reference ?? "");
  const [unitCost, setUnitCost] = useState<number | null>(first ? first.unitCost.amount / 100 : null);
  const choose = (chosen: string) => {
    setSupplierPartyId(chosen);
    const known = item?.suppliers.find((supplier) => supplier.supplierPartyId === chosen);
    if (known) {
      setReference(known.reference ?? "");
      setUnitCost(known.unitCost.amount / 100);
    }
  };
  /** The chosen supplier first, the item's others kept (its first one is the one the form changes). */
  const supplierValues = (): StockItemSupplierValues[] => [
    ...(supplierPartyId
      ? [{ supplierPartyId, reference: reference.trim(), unitCostAmount: Math.round(unitCost! * 100) }]
      : []),
    ...(item?.suppliers ?? [])
      .slice(1)
      .filter((supplier) => supplier.supplierPartyId !== supplierPartyId)
      .map((supplier) => ({
        supplierPartyId: supplier.supplierPartyId,
        reference: supplier.reference ?? "",
        unitCostAmount: supplier.unitCost.amount,
      })),
  ];
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        onSubmit({
          name: String(data.get("name")).trim(),
          sku: String(data.get("sku")).trim(),
          unit,
          minimum,
          ...(suppliers ? { suppliers: supplierValues() } : {}),
        });
      }}
    >
      <TextField
        label={say(STOCK_WORDS.item.name, locale)}
        name="name"
        defaultValue={item?.name}
        required
        maxLength={STOCK_ITEM_NAME_MAXIMUM_LENGTH}
        disabled={pending}
        {...errorOn("name")}
      />
      <TextField
        label={say(STOCK_WORDS.item.sku, locale)}
        name="sku"
        defaultValue={item?.sku}
        required
        maxLength={SKU_MAXIMUM_LENGTH}
        disabled={pending}
        {...errorOn("sku")}
      />
      <Select
        label={say(STOCK_WORDS.item.unit, locale)}
        value={unit}
        onChange={(value) => setUnit(value as StockUnit)}
        disabled={pending}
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
        disabled={pending}
        {...errorOn("minimum")}
      />
      {suppliers && (
        <>
          <Select
            label={say(STOCK_WORDS.order.supplier, locale)}
            value={supplierPartyId}
            onChange={choose}
            disabled={pending}
            options={[
              { value: "", label: say(STOCK_WORDS.item.noSupplier, locale) },
              ...suppliers.map((supplier) => ({ value: supplier.id, label: supplier.name })),
            ]}
          />
          {supplierPartyId && (
            <>
              <TextField
                label={say(STOCK_WORDS.order.reference, locale)}
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                maxLength={REFERENCE_MAXIMUM_LENGTH}
                disabled={pending}
                {...errorOn("reference")}
              />
              <NumberField
                label={say(STOCK_WORDS.item.unitCost, locale)}
                words={numberWords(locale)}
                locale={numberLocale(locale)}
                value={unitCost}
                onChange={setUnitCost}
                min={0}
                step={1}
                decimals={2}
                prefix={currencySymbol(currency, numberLocale(locale))}
                hint={say(STOCK_WORDS.item.unitCostHint, locale)}
                disabled={pending}
                {...(unitCost === null
                  ? { error: say(STOCK_WORDS.item.unitCostMissing, locale) }
                  : errorOn("unit-cost"))}
              />
            </>
          )}
        </>
      )}
      <div className={styles.buttons}>
        <Button type="button" look="plain" onClick={onCancel}>
          {say(STOCK_WORDS.common.cancel, locale)}
        </Button>
        <Button
          type="submit"
          look="primary"
          disabled={Boolean(supplierPartyId) && unitCost === null}
          pending={pending}
          pendingLabel={say(STOCK_WORDS.common.saving, locale)}
        >
          {say(STOCK_WORDS.common.save, locale)}
        </Button>
      </div>
    </form>
  );
}
