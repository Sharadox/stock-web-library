"use client";
import { Suspense, use, useMemo, useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { Card } from "@sharadox/interface-web-library/card";
import { EmptyState } from "@sharadox/interface-web-library/empty-state";
import { Section, SectionAction } from "@sharadox/interface-web-library/section";
import { SkeletonValue } from "@sharadox/interface-web-library/skeleton-value";
import { TextField } from "@sharadox/interface-web-library/text-field";
import { useOptimisticList } from "@sharadox/interface-web-library/optimistic-list";
import { useScreenAction } from "@sharadox/interface-web-library/screen-action";
import { explainStockRefusal, STOCK_WORDS, say } from "@sharadox/stock-web-library/stock-words";
import { WarehouseCard } from "@sharadox/stock-web-library/warehouse-card";
import styles from "./index.module.scss";
import type { Warehouse } from "@sharadox/stock-web-library/stock/type";
import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { WarehouseSectionProperties } from "@sharadox/stock-web-library/warehouse-section/type";

type Shown = Omit<WarehouseSectionProperties, "warehouses"> & { warehouses: readonly Warehouse[] | undefined };

/**
 * The section: Add Warehouse in its heading's row (its own, or the page section's around it with `hideTitle`), then one
 * card per warehouse, or a skeleton while they are on their way.
 */
function SectionView({ locale, warehouses, onCreateWarehouse, onDeleteWarehouse, hideTitle, ...card }: Shown) {
  const words = useMemo(
    () => ({
      done: say(STOCK_WORDS.common.saved, locale),
      failed: say(STOCK_WORDS.common.failed, locale),
      explain: (refusal: { reason: string }) => explainStockRefusal(refusal, locale),
    }),
    [locale],
  );
  const run = useScreenAction(words);
  const list = useOptimisticList(warehouses ?? [], (warehouse) => warehouse.identifier);
  const [adding, setAdding] = useState(false);
  // The server answering the form, and its refusal's words, shown on the field with everything typed kept.
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = (shown: boolean) => {
    setError(null);
    setAdding(shown);
  };
  const body = (
    <>
      <SectionAction>
        <Button look="secondary" icon="plus" disabled={warehouses === undefined || adding} onClick={() => open(true)}>
          {say(STOCK_WORDS.warehouse.add, locale)}
        </Button>
      </SectionAction>
      {adding && (
        <Card>
          <form
            className={styles.form}
            onSubmit={async (event) => {
              event.preventDefault();
              const identifier = String(new FormData(event.currentTarget).get("identifier")).trim();
              // One already listed isn't shown twice, yet the server decides: its refusal shows on the field and as a
              // notification.
              let answer = null as ScreenAnswer;
              setError(null);
              setSaving(true);
              const done = await list.add({ id: "", identifier, addressId: null, locations: [] }, () =>
                run(
                  async () => (answer = await onCreateWarehouse({ identifier })),
                  say(STOCK_WORDS.common.added, locale),
                ),
              );
              setSaving(false);
              if (done) setAdding(false);
              else setError(answer && explainStockRefusal(answer, locale));
            }}
          >
            <TextField
              label={say(STOCK_WORDS.warehouse.identifier, locale)}
              name="identifier"
              required
              maxLength={64}
              hint={say(STOCK_WORDS.warehouse.identifierHint, locale)}
              disabled={saving}
              error={error}
            />
            <div className={styles.buttons}>
              <Button type="button" look="plain" onClick={() => open(false)}>
                {say(STOCK_WORDS.common.cancel, locale)}
              </Button>
              <Button
                type="submit"
                look="primary"
                pending={saving}
                pendingLabel={say(STOCK_WORDS.common.saving, locale)}
              >
                {say(STOCK_WORDS.common.save, locale)}
              </Button>
            </div>
          </form>
        </Card>
      )}
      {warehouses === undefined ? (
        <SkeletonValue width="24ch" label={say(STOCK_WORDS.common.loading, locale)} />
      ) : (
        list.items.length === 0 && (
          <EmptyState
            compact
            icon="package"
            title={say(STOCK_WORDS.warehouse.noWarehouses, locale)}
            description={say(STOCK_WORDS.warehouse.noWarehousesText, locale)}
          />
        )
      )}
      {list.items.map(({ item, pending }) => (
        <WarehouseCard
          key={item.identifier}
          locale={locale}
          warehouse={item}
          pending={pending || !item.id}
          words={words}
          onDelete={
            onDeleteWarehouse &&
            (() =>
              void list.remove(item.identifier, () =>
                run(() => onDeleteWarehouse(item.id), say(STOCK_WORDS.common.deleted, locale)),
              ))
          }
          {...card}
        />
      ))}
    </>
  );
  return hideTitle ? (
    <div className={styles.section}>{body}</div>
  ) : (
    <Section
      title={say(STOCK_WORDS.warehouse.warehouses, locale)}
      description={say(STOCK_WORDS.warehouse.warehousesText, locale)}
    >
      {body}
    </Section>
  );
}

/** The section once its warehouses are there. */
function LoadedSection({ warehouses, ...properties }: WarehouseSectionProperties) {
  return <SectionView {...properties} warehouses={warehouses instanceof Promise ? use(warehouses) : warehouses} />;
}

/**
 * The stock's Warehouses and Locations: Add Warehouse in the section heading's row, then one card per warehouse, closed
 * at first, opening to a searchable compact table of its storage locations, Add Location, and Print Labels (its label
 * sheet). Additions show at once and deletions go at once, with a loader
 * until the server answers, taken back if refused (a warehouse or location with stock history stays), with a
 * notification either way.
 *
 * @example
 * <WarehouseSection locale="en" warehouses={warehouses} labelHref={(warehouse) => `/en/stock/label/${warehouse.id}`} … />
 */
export function WarehouseSection(properties: WarehouseSectionProperties) {
  return (
    <Suspense fallback={<SectionView {...properties} warehouses={undefined} />}>
      <LoadedSection {...properties} />
    </Suspense>
  );
}
