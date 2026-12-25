"use client";
import Link from "next/link";
import { useState } from "react";
import { ActionMenu } from "@sharadox/interface-web-library/action-menu";
import { Button } from "@sharadox/interface-web-library/button";
import { ButtonGroup } from "@sharadox/interface-web-library/button-group";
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
 * One warehouse's card, closed at first: its name, how many locations, Show Locations, Print Labels and a More menu
 * (Delete). Opened, a search and a compact table of its storage locations (the code, a link to its page; its label's
 * code; a row's More menu with Delete), then Add Location. An added location shows at once and a deleted one goes at
 * once, with a loader until the server answers, taken back if refused.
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
  const [opened, setOpened] = useState(false);
  const [search, setSearch] = useState("");
  // The server answering Add Location, and its refusal's words, shown on the field with everything typed kept.
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = (shown: boolean) => {
    setError(null);
    setAdding(shown);
  };
  const name = warehouseName(warehouse.identifier);
  const panelId = `warehouse-${warehouse.identifier}-locations`;
  const count = locations.items.length;
  const toggle = say(opened ? STOCK_WORDS.warehouse.hideLocations : STOCK_WORDS.warehouse.showLocations, locale);
  const print = say(STOCK_WORDS.warehouse.printLabels, locale);
  // One row whose words never wrap: on a card too narrow for them the buttons show only their icons, so all three
  // keep the row, their words staying their names (hidden to the eye) and their tips (the interface's ButtonGroup).
  const buttons = (
    <ButtonGroup>
      <Button
        look="secondary"
        icon={opened ? "chevron-up" : "chevron-down"}
        aria-expanded={opened}
        aria-controls={panelId}
        onClick={() => setOpened(!opened)}
      >
        {toggle}
      </Button>
      {labelHref && (
        <Button look="secondary" icon="qr-code" href={labelHref(warehouse)} arrow={false}>
          {print}
        </Button>
      )}
      {onDelete && (
        <ActionMenu
          label={`${say(STOCK_WORDS.warehouse.more, locale)} ${name}`}
          items={[
            {
              key: "delete",
              label: say(STOCK_WORDS.common.delete, locale),
              icon: "trash",
              tone: "danger",
              disabled: pending,
              onSelect: onDelete,
            },
          ]}
        />
      )}
    </ButtonGroup>
  );
  const wanted = search.trim().toLowerCase();
  const shown = locations.items.filter(
    ({ item }) => item.code.toLowerCase().includes(wanted) || item.labelCode.toLowerCase().includes(wanted),
  );
  return (
    <div className={pending ? styles.pending : undefined} aria-busy={pending || undefined}>
      <Card
        title={name}
        description={`${count} ${say(count === 1 ? STOCK_WORDS.warehouse.location : STOCK_WORDS.warehouse.locations, locale)}`}
        action={buttons}
        actionPlace="head"
      >
        {opened && (
          <div id={panelId} className={styles.panel}>
            {count === 0 ? (
              <p className={styles.none}>{say(STOCK_WORDS.warehouse.noLocations, locale)}</p>
            ) : (
              <>
                <TextField
                  type="search"
                  label={say(STOCK_WORDS.warehouse.searchLocations, locale)}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
                {shown.length === 0 ? (
                  <p className={styles.none}>{say(STOCK_WORDS.warehouse.noMatch, locale)}</p>
                ) : (
                  <table className={styles.table}>
                    <caption className={styles.caption}>
                      {`${say(STOCK_WORDS.warehouse.locations, locale)} · ${name}`}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">{say(STOCK_WORDS.warehouse.code, locale)}</th>
                        <th scope="col">{say(STOCK_WORDS.warehouse.label, locale)}</th>
                        <th scope="col" className={styles.actions}>
                          <span className={styles.caption}>{say(STOCK_WORDS.warehouse.actions, locale)}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map(({ item, pending: moving }) => (
                        <tr
                          key={item.code}
                          className={moving ? styles.pending : undefined}
                          aria-busy={moving || undefined}
                        >
                          <td className={styles.code}>
                            {locationHref && item.id ? (
                              <Link href={locationHref(item)}>{item.code}</Link>
                            ) : (
                              <strong>{item.code}</strong>
                            )}
                          </td>
                          <td className={styles.label}>{item.labelCode}</td>
                          <td className={styles.actions}>
                            {onDeleteLocation && (
                              <ActionMenu
                                label={`${say(STOCK_WORDS.warehouse.more, locale)} ${item.code}`}
                                items={[
                                  {
                                    key: "delete",
                                    label: say(STOCK_WORDS.common.delete, locale),
                                    icon: "trash",
                                    tone: "danger",
                                    disabled: moving || !item.id,
                                    onSelect: () =>
                                      void locations.remove(item.code, () =>
                                        run(() => onDeleteLocation(item.id), say(STOCK_WORDS.common.deleted, locale)),
                                      ),
                                  },
                                ]}
                              />
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </>
            )}
          </div>
        )}
        {adding ? (
          <form
            className={styles.form}
            onSubmit={async (event) => {
              event.preventDefault();
              const code = String(new FormData(event.currentTarget).get("code")).trim().toUpperCase();
              // One already listed isn't shown twice, yet the server decides: its refusal shows on the field and as a
              // notification.
              let answer = null as ScreenAnswer;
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
                  async () => (answer = await onCreateLocation({ warehouseId: warehouse.id, code })),
                  say(STOCK_WORDS.common.added, locale),
                ),
              );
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
          opened && (
            <Button look="secondary" icon="plus" disabled={pending || !warehouse.id} onClick={() => open(true)}>
              {say(STOCK_WORDS.warehouse.addLocation, locale)}
            </Button>
          )
        )}
      </Card>
    </div>
  );
}
