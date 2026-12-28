import type { Kysely } from "kysely";
import type { z } from "zod";
import type { StockDatabase } from "@sharadox/stock-web-library/stock-database/type";
import type { StockOptions } from "@sharadox/stock-web-library/stock/type";

/** The four ways of an Action in the account system. */
export type StockOperationWay = "create" | "read" | "write" | "delete";

/**
 * One operation an API (and an agent) can call, declared once: its name (`<object>-<verb>`, served at
 * `/api/<object>/<verb>`), the way of the Action it needs (the application picks the Action: `stock` for the
 * catalogue, warehouses, locations, movements and reservations, `supplier-order` for orders and arrivals), what it
 * does, its input and output schemas, and what runs it with the parsed input.
 */
export interface StockOperation<Input extends z.ZodType = z.ZodType, Output extends z.ZodType = z.ZodType> {
  name: string;
  way: StockOperationWay;
  description: string;
  input: Input;
  output: Output;
  run: (database: Kysely<StockDatabase>, input: z.infer<Input>) => Promise<z.infer<Output>>;
}

/** What the stock operations are given: the stock's options, and the address a label's QR code holds. */
export interface StockOperationOptions extends StockOptions {
  /** A label code's address (`https://platform.example.com/s/<code>`), which the application answers. */
  labelAddress: (labelCode: string) => string;
}
