# Changelog

What changed in each version of `@sharadox/stock-web-library`, newest first.

## 0.2.2

Documentation from its JSDoc: documentation.json, llms.txt and a short README, written by documentation-generate; a shorter agent guide.

## 0.2.1

A warehouse's Show Locations, Print Labels and More are an interface ButtonGroup: their words never wrap, and on a card too narrow for them they show only their icons, with tips (interface 0.6.1-development.103). The in-memory Postgres tests and their hooks get 60 seconds instead of Vitest's 10.

## 0.2.0

Each section is an interface Section with its Add in its heading's row (or the page section's, `hideTitle`), never alone in a card; no card around the supplier orders' cards (`hideTitle` added). A warehouse is closed at first and opens to a searchable compact table of its locations, each row's Delete in its More menu, the warehouse's Delete in its own. Cards keep their actions on the heading's line (interface Card actionPlace head): Add Item, New Supplier Order, Add Warehouse, a warehouse's Print Labels and Delete, an order's state; so the items table keeps the card's whole width. A warehouse's Delete and Cancel Order are secondary buttons. interface-web-library 0.6.0. Then development's 0.1.16 (below) folded in. Then development's 0.1.17 (below) folded in. The items table fits its card (the name and Where wrap). A narrow warehouse card (a 320 px phone) shows its head buttons as icons, their words kept as names and tips, so all three share one row.

## 0.1.17

interface-web-library 0.5.13: on a phone a card's buttons share the row even when drawn wide.

## 0.1.16

interface-web-library 0.5.12: a card's actions on one row, open lists never painted over.

## 0.1.15

One copy of each library: interface 0.5.11, money 0.1.10, qr-code 0.1.10, file 0.1.13.

## 0.1.14

Titled cards and sections say what they are, in plain words (English and Portuguese); a unit test checks none goes without. Interface 0.5.10, money 0.1.9.

## 0.1.13

interface-web-library 0.5.9 (notifications above dialogs) and the builds using it.

## 0.1.12

Adding a warehouse identifier or location code already listed asks the server (no second row), whose refusal shows on its field and as a notification; built with interface-web-library 0.5.8-development.69.

## 0.1.11

Add Item with an SKU another item already has asks the server, so its refusal shows on SKU and as a notification; a warehouse identifier or location code already listed is refused on its field and as a notification.

## 0.1.10

A supplier's reference for a stock item is optional: an empty one counts as none (migration 0003 moves it to its presence table, stock_item_supplier_reference). A refused Add or Edit (items, supplier orders, warehouses, locations, Move Here, Record Arrival) keeps its form open with everything typed, the refusal shown on the field it is about, with a loader on Save while the server answers.

## 0.1.9

An item added in Stock shows once: it is known by its SKU, so the page's own row takes over from the one shown at once (it showed twice until a reload), and Edit and Delete wait for the server's row. A supplier chosen without a Unit Cost says so under the field (Save waited with no reason). Uses interface-web-library 0.5.7-development.66, money-web-library 0.1.6-development.24 and qr-code-web-library 0.1.6-development.24.

## 0.1.8

Uses the newest development builds (web-library 0.12.1-development.75, interface-web-library 0.5.5-development.59 and the libraries below them), so the Luis Pires Decor sites install one copy of each.

## 0.1.7

StockItemSection and WarehouseSection take hideTitle, for a page whose section heading already names them. The Items table starts by name, A to Z, and its sort select says so (it said Sort By as its label and its value).

## 0.1.6

Supplier orders get a screen: New Supplier Order (a supplier, lines of stock items with quantities and unit costs, Save as Draft or Place Order) and Edit on drafts; the stock item form sets the item's supplier, reference and unit cost.

## 0.1.5

Uses interface-web-library 0.5.4-development.56, money-web-library 0.1.4-development.17 and qr-code-web-library 0.1.4-development.17, so the platform installs one copy of each.

## 0.1.4

Migration 0002-author-delete: deleting an account behind a placed supplier order, an arrival or a movement no longer fails; a placed order's lines and the history still never change.

## 0.1.3

interface-web-library 0.5.3: one copy.

## 0.1.2

LabelSheet centers the sheet only while it fits (safe center): on a phone it scrolls from its first label. Moves to interface-web-library 0.5.2-development.50 and money-web-library 0.1.2-development.11, the one interface build every site shares. It moves to qr-code-web-library 0.1.2-development.11 too.

## 0.1.1

Pins the platform's shared development builds: interface-web-library 0.5.0-development.43, money-web-library 0.1.1-development.7 and qr-code-web-library 0.1.1-development.7, so every platform library gets one copy of each.

## 0.1.0

Stock for web applications. Tables, triggers and the `stock_level` view (migration `0001-stock`, recorded in
`stock_migration`); warehouses and storage locations with QR label codes; stock items with units, suppliers' prices
and minimums; supplier orders (draft, placed, partly arrived, arrived, canceled) and arrivals; uses, transfers and
adjustments; reservations; levels on hand, reserved and free, and where each thing is; `StockRefusal`; the agent
operations (`createStockOperations`); the screens (Items, Warehouses and Locations, Supplier Orders, Record Arrival
with a QR scan, a location's page with Move Here, where an item is, A4 label sheets) in English and Portuguese; and
`createTestStockDatabase`. Started from the Sharadox library template.
