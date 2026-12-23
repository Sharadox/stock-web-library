import { auditMigration } from "@sharadox/database-web-library/audit-migration";
import { checkIdentifier } from "@sharadox/database-web-library/identifier";
import { typeCountMigration } from "@sharadox/database-web-library/type-count-migration";
import { createTypeCheck } from "@sharadox/database-web-library/type-check-create";
import { createTypeTable } from "@sharadox/database-web-library/type-table-create";
import type { Migration } from "@sharadox/database-web-library/migration/type";
import type { StockMigrationOptions, StockOutsideReference } from "@sharadox/stock-web-library/stock-migration/type";

/** The table that records which stock migrations a database has applied, in the stock's schema. */
export const STOCK_MIGRATION_TABLE = "stock_migration";

/** Every table the stock migrations make (besides the migration records and the `stock_level` view). */
export const STOCK_TABLES = [
  "warehouse",
  "warehouse_address",
  "storage_location",
  "storage_location_label",
  "stock_item",
  "stock_item_unit_meter",
  "stock_item_unit_square_meter",
  "stock_item_unit_piece",
  "stock_item_unit_kilogram",
  "stock_item_supplier",
  "stock_item_supplier_reference",
  "stock_item_minimum",
  "supplier_order",
  "supplier_order_reference",
  "supplier_order_expected",
  "supplier_order_placed",
  "supplier_order_canceled",
  "supplier_order_line",
  "supplier_order_line_arrived",
  "stock_movement",
  "stock_movement_arrival",
  "stock_movement_use",
  "stock_movement_transfer",
  "stock_movement_adjustment",
  "stock_movement_location",
  "stock_reservation",
  "stock_reservation_released",
] as const;

/**
 * The columns naming another library's things by id, without a foreign key, so this library depends on no other
 * domain library: an application composing them (the platform's link migrations) adds the keys, each `RESTRICT` (a
 * supplier can't go while its prices or orders name it, nor an address while a warehouse is there).
 */
export const STOCK_OUTSIDE_REFERENCES: readonly StockOutsideReference[] = [
  { table: "warehouse_address", column: "address_id", references: "address", onDelete: "restrict" },
  { table: "stock_item_supplier", column: "supplier_party_id", references: "party", onDelete: "restrict" },
  { table: "supplier_order", column: "supplier_party_id", references: "party", onDelete: "restrict" },
];

/** An id column, the same in every table. */
const ID = "id uuid primary key default uuidv7() check (uuid_extract_version(id) = 7)";

/** A text a person typed, trimmed, from 1 to `maximum` characters. */
const typed = (column: string, maximum: number) =>
  `${column} text not null check (${column} = btrim(${column}) and char_length(${column}) between 1 and ${maximum})`;

/** A quantity: three decimals, above zero unless told. */
const quantity = (column = "quantity", rule = `${column} > 0`) => `${column} numeric(12,3) not null check (${rule})`;

/** An amount in minor units, never negative. */
const amount = (column: string) => `${column} bigint not null check (${column} >= 0)`;

/** A presence table holding only the thing it marks, once per thing (a fact or a value), with its own columns. */
const mark = (table: string, thing: string, extra = "") => `
      create table ${table} (
        ${ID},
        ${thing}_id uuid not null unique references ${thing} (id) on delete cascade${extra}
      );
      select audit_columns('${table}');`;

/** A trigger function refusing with `message` when `condition` holds for the new row. */
const refuse = (schema: string, name: string, condition: string, message: string) => `
      create function ${name}() returns trigger
      language plpgsql set search_path = ${schema} as $$
      begin
        if ${condition} then
          raise exception '${message}' using errcode = '23514';
        end if;
        return new;
      end $$;`;

const MOVEMENT_KINDS = [
  "stock_movement_arrival",
  "stock_movement_use",
  "stock_movement_transfer",
  "stock_movement_adjustment",
];

/** The first migration: every table, view, check and function of the stock. */
function stockMigration(schema: string, actorTable: string): string {
  return `
      create schema if not exists ${schema};
      ${auditMigration({ schema, actorTable })}
      ${typeCountMigration(schema)}

      -- Warehouses: a configuration row with its identifier (its words come from the application), maybe an address,
      -- and its storage locations (shelves, bays), each with a code and a label to scan.
      create table warehouse (
        ${ID},
        identifier text not null constraint warehouse_identifier_check
          check (identifier ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(identifier) <= 64)
      );
      create unique index warehouse_identifier_key on warehouse (lower(identifier));
      select audit_columns('warehouse');
      ${mark("warehouse_address", "warehouse", ",\n        address_id uuid not null")}
      create index warehouse_address_address on warehouse_address (address_id);
      create table storage_location (
        ${ID},
        warehouse_id uuid not null references warehouse (id) on delete cascade,
        code text not null constraint storage_location_code_check
          check (code ~ '^[A-Z0-9]+(-[A-Z0-9]+)*$' and char_length(code) <= 20),
        position integer not null check (position >= 0),
        constraint storage_location_code_key unique (warehouse_id, code)
      );
      select audit_columns('storage_location');
      ${mark(
        "storage_location_label",
        "storage_location",
        ",\n        code text not null unique constraint storage_location_label_code_check check (code ~ '^[0-9A-HJKMNP-TV-Z]{8}$')",
      )}

      -- The catalogue: what the company keeps (fabrics, foam, rails), in exactly one unit, with suppliers' prices.
      create table stock_item (${ID}, ${typed("name", 200)}, ${typed("sku", 64)});
      create unique index stock_item_sku_key on stock_item (lower(sku));
      select audit_columns('stock_item');
      ${createTypeTable("stock_item_unit_meter", "stock_item")}
      ${createTypeTable("stock_item_unit_square_meter", "stock_item")}
      ${createTypeTable("stock_item_unit_piece", "stock_item")}
      ${createTypeTable("stock_item_unit_kilogram", "stock_item")}
      ${createTypeCheck(
        "stock_item",
        ["stock_item_unit_meter", "stock_item_unit_square_meter", "stock_item_unit_piece", "stock_item_unit_kilogram"],
        "exactly-one",
      )}
      create table stock_item_supplier (
        ${ID},
        stock_item_id uuid not null references stock_item (id) on delete cascade,
        supplier_party_id uuid not null,
        ${typed("supplier_reference", 100)},
        ${amount("unit_cost_amount")},
        constraint stock_item_supplier_key unique (stock_item_id, supplier_party_id)
      );
      create index stock_item_supplier_party on stock_item_supplier (supplier_party_id);
      select audit_columns('stock_item_supplier');
      ${mark("stock_item_minimum", "stock_item", `,\n        ${quantity()}`)}

      -- Supplier orders: a draft, placed, then arriving line by line (partial arrivals add up), or canceled before
      -- anything arrived.
      create table supplier_order (
        ${ID},
        supplier_party_id uuid not null,
        number text not null unique constraint supplier_order_number_check
          check (number ~ '^[A-Z0-9]+(-[A-Z0-9]+)*$' and char_length(number) <= 32)
      );
      create index supplier_order_party on supplier_order (supplier_party_id);
      select audit_columns('supplier_order');
      ${mark("supplier_order_reference", "supplier_order", `,\n        ${typed("value", 100)}`)}
      ${mark("supplier_order_expected", "supplier_order", ",\n        date date not null")}
      ${mark("supplier_order_placed", "supplier_order")}
      ${mark("supplier_order_canceled", "supplier_order")}
      create table supplier_order_line (
        ${ID},
        supplier_order_id uuid not null references supplier_order (id) on delete cascade,
        stock_item_id uuid not null references stock_item (id) on delete restrict,
        ${quantity()},
        ${amount("unit_cost_amount")}
      );
      create index supplier_order_line_order on supplier_order_line (supplier_order_id);
      create index supplier_order_line_item on supplier_order_line (stock_item_id);
      select audit_columns('supplier_order_line');

      -- Stock movements: every change of stock, of exactly one kind; never changed once written.
      create table stock_movement (
        ${ID},
        stock_item_id uuid not null references stock_item (id) on delete restrict,
        ${quantity("quantity", "quantity <> 0")}
      );
      select audit_columns('stock_movement');
      create index stock_movement_item on stock_movement (stock_item_id, created_at);
      create table supplier_order_line_arrived (
        ${ID},
        supplier_order_line_id uuid not null references supplier_order_line (id) on delete restrict,
        ${quantity()},
        storage_location_id uuid not null references storage_location (id) on delete restrict
      );
      create index supplier_order_line_arrived_line on supplier_order_line_arrived (supplier_order_line_id);
      create index supplier_order_line_arrived_location on supplier_order_line_arrived (storage_location_id);
      select audit_columns('supplier_order_line_arrived');
      ${mark(
        "stock_movement_arrival",
        "stock_movement",
        ",\n        supplier_order_line_arrived_id uuid not null unique references supplier_order_line_arrived (id) on delete restrict",
      )}
      ${createTypeTable("stock_movement_use", "stock_movement")}
      ${mark(
        "stock_movement_transfer",
        "stock_movement",
        `,
        from_location_id uuid not null references storage_location (id) on delete restrict,
        to_location_id uuid not null references storage_location (id) on delete restrict,
        constraint stock_movement_transfer_location_check check (from_location_id <> to_location_id)`,
      )}
      create index stock_movement_transfer_from on stock_movement_transfer (from_location_id);
      create index stock_movement_transfer_to on stock_movement_transfer (to_location_id);
      ${mark("stock_movement_adjustment", "stock_movement", `,\n        ${typed("reason_text", 2000)}`)}
      ${createTypeCheck("stock_movement", MOVEMENT_KINDS, "exactly-one")}
      ${mark(
        "stock_movement_location",
        "stock_movement",
        ",\n        storage_location_id uuid not null references storage_location (id) on delete restrict",
      )}
      create index stock_movement_location_location on stock_movement_location (storage_location_id);

      -- Reservations: stock set aside (for an item of a job, the application's link), until used or freed.
      create table stock_reservation (
        ${ID},
        stock_item_id uuid not null references stock_item (id) on delete restrict,
        ${quantity()}
      );
      create index stock_reservation_item on stock_reservation (stock_item_id);
      select audit_columns('stock_reservation');
      ${mark("stock_reservation_released", "stock_reservation")}

      -- Stock on hand per item and location: the sum of the movements, never stored.
      create view stock_level as
        select change.stock_item_id, change.storage_location_id, sum(change.quantity)::numeric(12,3) as quantity
        from (
          select movement.stock_item_id, place.storage_location_id, movement.quantity
            from stock_movement movement join stock_movement_location place on place.stock_movement_id = movement.id
          union all
          select movement.stock_item_id, transfer.from_location_id, -movement.quantity
            from stock_movement movement join stock_movement_transfer transfer on transfer.stock_movement_id = movement.id
          union all
          select movement.stock_item_id, transfer.to_location_id, movement.quantity
            from stock_movement movement join stock_movement_transfer transfer on transfer.stock_movement_id = movement.id
        ) change
        group by change.stock_item_id, change.storage_location_id
        having sum(change.quantity) <> 0;

      -- A supplier order's state, from its facts: canceled, draft, placed, partly-arrived or arrived.
      create function supplier_order_state(target uuid) returns text
      language sql stable set search_path = ${schema} as $$
        select case
          when exists (select 1 from supplier_order_canceled where supplier_order_id = target) then 'canceled'
          when not exists (select 1 from supplier_order_placed where supplier_order_id = target) then 'draft'
          when not exists (select 1 from supplier_order_line_arrived arrived
            join supplier_order_line line on line.id = arrived.supplier_order_line_id
            where line.supplier_order_id = target) then 'placed'
          when exists (select 1 from supplier_order_line line where line.supplier_order_id = target
            and line.quantity > coalesce((select sum(arrived.quantity) from supplier_order_line_arrived arrived
              where arrived.supplier_order_line_id = line.id), 0)) then 'partly-arrived'
          else 'arrived'
        end
      $$;

      -- Lines change only while the order is a draft.
      ${refuse(
        schema,
        "supplier_order_line_draft_check",
        "supplier_order_state(new.supplier_order_id) <> 'draft'",
        "a supplier order''s lines change only while it is a draft",
      )}
      create trigger supplier_order_line_draft_check before insert or update on supplier_order_line
        for each row execute function supplier_order_line_draft_check();

      -- An order is placed once, with at least one line, and never once canceled.
      ${refuse(
        schema,
        "supplier_order_place_check",
        `exists (select 1 from supplier_order_canceled where supplier_order_id = new.supplier_order_id)
          or not exists (select 1 from supplier_order_line where supplier_order_id = new.supplier_order_id)`,
        "a supplier order is placed with lines, and never once canceled",
      )}
      create trigger supplier_order_place_check before insert on supplier_order_placed
        for each row execute function supplier_order_place_check();

      -- An order is canceled only while nothing of it has arrived.
      ${refuse(
        schema,
        "supplier_order_cancel_check",
        `exists (select 1 from supplier_order_line_arrived arrived
          join supplier_order_line line on line.id = arrived.supplier_order_line_id
          where line.supplier_order_id = new.supplier_order_id)`,
        "a supplier order is canceled only while nothing of it has arrived",
      )}
      create trigger supplier_order_cancel_check before insert on supplier_order_canceled
        for each row execute function supplier_order_cancel_check();

      -- Arrivals come only for a placed order, never beyond the line's quantity.
      ${refuse(
        schema,
        "supplier_order_line_arrived_check",
        `supplier_order_state((select supplier_order_id from supplier_order_line where id = new.supplier_order_line_id))
            not in ('placed', 'partly-arrived')
          or (select line.quantity from supplier_order_line line where line.id = new.supplier_order_line_id)
            < new.quantity + coalesce((select sum(arrived.quantity) from supplier_order_line_arrived arrived
              where arrived.supplier_order_line_id = new.supplier_order_line_id), 0)`,
        "an arrival comes for a placed order, within its line''s quantity",
      )}
      create trigger supplier_order_line_arrived_check before insert on supplier_order_line_arrived
        for each row execute function supplier_order_line_arrived_check();

      -- Movements and arrivals are history: never changed once written.
      create function stock_history_check() returns trigger
      language plpgsql set search_path = ${schema} as $$
      begin
        raise exception '% is history and never changes', tg_table_name using errcode = '23514';
      end $$;
      ${["supplier_order_line_arrived", "stock_movement", ...MOVEMENT_KINDS, "stock_movement_location"]
        .map(
          (table) => `
      create trigger stock_history_check before update on ${table}
        for each row when (old.* is distinct from new.*) execute function stock_history_check();`,
        )
        .join("")}

      -- A movement's shape, at commit: an arrival adds its arrival's quantity at the arrival's location, a use takes
      -- some away at a location, an adjustment counts at a location, and a transfer moves an amount between two
      -- locations (and has no location of its own).
      create function stock_movement_shape_check() returns trigger
      language plpgsql set search_path = ${schema} as $$
      declare
        movement stock_movement;
        located boolean;
      begin
        select * into movement from stock_movement where id = new.id;
        if not found then return null; end if;
        located := exists (select 1 from stock_movement_location where stock_movement_id = movement.id);
        if exists (select 1 from stock_movement_transfer where stock_movement_id = movement.id) then
          if located or movement.quantity < 0 then
            raise exception 'a transfer moves an amount above zero between two locations' using errcode = '23514';
          end if;
        elsif not located then
          raise exception 'an arrival, a use or an adjustment happens at a location' using errcode = '23514';
        elsif exists (select 1 from stock_movement_use where stock_movement_id = movement.id) and movement.quantity > 0 then
          raise exception 'a use takes stock away' using errcode = '23514';
        elsif exists (select 1 from stock_movement_arrival kind
          join supplier_order_line_arrived arrived on arrived.id = kind.supplier_order_line_arrived_id
          where kind.stock_movement_id = movement.id and (arrived.quantity <> movement.quantity
            or arrived.storage_location_id <> (select storage_location_id from stock_movement_location
              where stock_movement_id = movement.id))) then
          raise exception 'an arrival adds its quantity at its location' using errcode = '23514';
        end if;
        return null;
      end $$;
      create constraint trigger stock_movement_shape_check after insert on stock_movement
        deferrable initially deferred for each row execute function stock_movement_shape_check();
`;
}

/** A row's own data, apart from the audit columns (which the database fills, and empties when an author goes). */
const OWN_DATA = (row: "new" | "old") =>
  `(to_jsonb(${row}) - array['created_at', 'created_by', 'last_updated_at', 'last_updated_by'])`;

/**
 * 0002: deleting an Application Account empties its records' `created_by` and `last_updated_by` (`ON DELETE SET
 * NULL`), an update that the "lines change only while a draft" and "history never changes" checks refused, so an
 * account behind a placed supplier order or a movement couldn't be deleted. Both checks now look at the row's own
 * data only: a placed order's lines and the history still never change.
 */
function authorDeleteMigration(schema: string): string {
  return `
      create or replace function supplier_order_line_draft_check() returns trigger
      language plpgsql set search_path = ${schema} as $$
      begin
        if supplier_order_state(new.supplier_order_id) <> 'draft'
          and (tg_op = 'INSERT' or ${OWN_DATA("new")} is distinct from ${OWN_DATA("old")}) then
          raise exception 'a supplier order''s lines change only while it is a draft' using errcode = '23514';
        end if;
        return new;
      end $$;

      create or replace function stock_history_check() returns trigger
      language plpgsql set search_path = ${schema} as $$
      begin
        if ${OWN_DATA("new")} is distinct from ${OWN_DATA("old")} then
          raise exception '% is history and never changes', tg_table_name using errcode = '23514';
        end if;
        return new;
      end $$;
`;
}

/**
 * 0003: a supplier's reference for a stock item is optional (not every supplier gives one), so it moves out of
 * `stock_item_supplier` into its presence table, `stock_item_supplier_reference`, a row only when there is one; every
 * reference already written moves with it.
 */
function supplierReferenceMigration(): string {
  return `
      ${mark("stock_item_supplier_reference", "stock_item_supplier", `,\n        ${typed("value", 100)}`)}
      insert into stock_item_supplier_reference (stock_item_supplier_id, value)
        select id, supplier_reference from stock_item_supplier;
      alter table stock_item_supplier drop column supplier_reference;
`;
}

/**
 * stock-web-library's migrations, forward only, for `migrate` (or `migrateStock`, which runs them in the right
 * schema): the stock's tables and the `stock_level` view in `schema` (`platform` unless told), with the audit columns
 * referencing `actorTable` (`account.application_account`) and the actor setting `<schema>.actor`. The same options
 * must be given every time, or the migrations read as changed.
 *
 * @example
 * await migrate(database, createStockMigrations(), { table: STOCK_MIGRATION_TABLE });
 */
export function createStockMigrations({
  schema = "platform",
  actorTable = "account.application_account",
}: StockMigrationOptions = {}): Migration[] {
  checkIdentifier(schema, "schema");
  checkIdentifier(actorTable, "table", { qualified: true });
  return [
    { name: "0001-stock", sql: stockMigration(schema, actorTable) },
    { name: "0002-author-delete", sql: authorDeleteMigration(schema) },
    { name: "0003-supplier-reference", sql: supplierReferenceMigration() },
  ];
}
