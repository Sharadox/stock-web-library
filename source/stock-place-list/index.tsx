import Link from "next/link";
import { formatQuantity, STOCK_WORDS, say } from "@sharadox/stock-web-library/stock-words";
import styles from "./index.module.scss";
import type { StockPlaceListProperties } from "@sharadox/stock-web-library/stock-place-list/type";

/**
 * Where a stock item is, for whoever needs it (the feed's materials, a job's item, the stock list): each warehouse and
 * location code with the quantity there ("Workshop · F-03 · 12.5 m"), linked to the location's page when told, or
 * "None in Stock".
 *
 * @example
 * <StockPlaceList locale="en" places={item.level.places} unit={item.unit} warehouseName={(identifier) => words[identifier]} />
 */
export function StockPlaceList({
  locale,
  places,
  unit,
  warehouseName = (identifier) => identifier,
  locationHref,
}: StockPlaceListProperties) {
  if (places.length === 0) return <span className={styles.none}>{say(STOCK_WORDS.item.nowhere, locale)}</span>;
  return (
    <ul className={styles.list}>
      {places.map((place) => {
        const where = `${warehouseName(place.warehouseIdentifier)} · ${place.code}`;
        return (
          <li key={place.storageLocationId} className={styles.place}>
            {locationHref ? <Link href={locationHref(place)}>{where}</Link> : <span>{where}</span>}
            <strong>{formatQuantity(place.quantity, unit, locale)}</strong>
          </li>
        );
      })}
    </ul>
  );
}
