"use client";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { Card } from "@sharadox/interface-web-library/card";
import { useOptimisticList } from "@sharadox/interface-web-library/optimistic-list";
import { useScreenAction } from "@sharadox/interface-web-library/screen-action";
import { TextField } from "@sharadox/interface-web-library/text-field";
import { STOCK_WORDS, say } from "@sharadox/stock-web-library/stock-words";
import styles from "./index.module.scss";
import type { StorageLocation } from "@sharadox/stock-web-library/stock/type";
import type { WarehouseCardProperties } from "@sharadox/stock-web-library/warehouse-card/type";
import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";

/**
 * One warehouse's card: its name, Print Labels and Delete, its storage locations (each with its label's code, a link
 * to its page and Delete), and Add Location. An added location shows at once and a deleted one goes at once, with a
 * loader until the server answers, taken back if refused.
 *
 * @example
 * <WarehouseCard locale="en" warehouse={warehouse} words={words} onCreateLocation={create} onDeleteLocation={remove} />
 */
export function WarehouseCard({
  locale,
  warehouse,
  pending = false,
  warehouseName = (identifier) => identifier,
  labelHref,
  locationHref,
  onDelete,
  onCreateLocation,
  onDeleteLocation,
  words,
}: WarehouseCardProperties) {
  const run = useScreenAction(words);
  const locations = useOptimisticList(warehouse.locations, (location) => location.code);
  const [adding, setAdding] = useState(false);
  // The server answering Add Location, and its refusal's words, shown on the field with everything typed kept.
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = (shown: boolean) => {
    setError(null);
    setAdding(shown);
  };
  const name = warehouseName(warehouse.identifier);
  const buttons = (
    <div className={styles.buttons}>
      {labelHref && (
        <Button look="secondary" icon="qr-code" href={labelHref(warehouse)} arrow={false}>
          {say(STOCK_WORDS.warehouse.printLabels, locale)}
        </Button>
      )}
      {onDelete && (
        <Button look="plain" icon="trash" disabled={pending} onClick={onDelete}>
          {say(STOCK_WORDS.common.delete, locale)}
        </Button>
      )}
    </div>
  );
  return (
    <div className={pending ? styles.pending : undefined} aria-busy={pending || undefined}>
      <Card title={name} action={buttons}>
        {locations.items.length === 0 ? (
          <p className={styles.none}>{say(STOCK_WORDS.warehouse.noLocations, locale)}</p>
        ) : (
          <ul className={styles.locations} aria-label={`${say(STOCK_WORDS.warehouse.locations, locale)} · ${name}`}>
            {locations.items.map(({ item, pending: moving }) => (
              <li key={item.code} className={moving ? `${styles.location} ${styles.pending}` : styles.location}>
                <span className={styles.code}>
                  {locationHref && item.id ? (
                    <Link href={locationHref(item)}>{item.code}</Link>
                  ) : (
                    <strong>{item.code}</strong>
                  )}
                  <small>{item.labelCode}</small>
                </span>
                {onDeleteLocation && (
                  <Button
                    look="plain"
                    icon="trash"
                    disabled={moving || !item.id}
                    aria-label={`${say(STOCK_WORDS.common.delete, locale)} ${item.code}`}
                    onClick={() =>
                      void locations.remove(item.code, () =>
                        run(() => onDeleteLocation(item.id), say(STOCK_WORDS.common.deleted, locale)),
                      )
                    }
                  >
                    {say(STOCK_WORDS.common.delete, locale)}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {adding ? (
          <form
            className={styles.form}
            onSubmit={async (event) => {
              event.preventDefault();
              const code = String(new FormData(event.currentTarget).get("code")).trim().toUpperCase();
              // One already listed never reaches the server: its code is taken (said as the server would).
              let answer = null as ScreenAnswer;
              let sent = false;
              setError(null);
              setSaving(true);
              const shown: StorageLocation = {
                id: "",
                warehouseId: warehouse.id,
                warehouseIdentifier: warehouse.identifier,
                code,
                position: warehouse.locations.length,
                labelCode: "",
              };
              const done = await locations.add(shown, () =>
                run(
                  async () => {
                    sent = true;
                    return (answer = await onCreateLocation({ warehouseId: warehouse.id, code }));
                  },
                  say(STOCK_WORDS.common.added, locale),
                ),
              );
              // Taken without asking: said on the field and as a notification, as the server's refusal would be.
              if (!done && !sent) await run(async () => (answer = { reason: "code-taken" }));
              setSaving(false);
              if (done) setAdding(false);
              else setError(answer && words.explain(answer));
            }}
          >
            <TextField
              label={say(STOCK_WORDS.warehouse.code, locale)}
              name="code"
              required
              maxLength={20}
              hint={say(STOCK_WORDS.warehouse.codeHint, locale)}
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
        ) : (
          <Button look="secondary" icon="plus" disabled={pending || !warehouse.id} onClick={() => open(true)}>
            {say(STOCK_WORDS.warehouse.addLocation, locale)}
          </Button>
        )}
      </Card>
    </div>
  );
}
