// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { StockPlaceList } from "@sharadox/stock-web-library/stock-place-list";

afterEach(cleanup);

const places = [
  { storageLocationId: "l1", warehouseId: "w1", warehouseIdentifier: "workshop", code: "F-03", quantity: 12.5 },
  { storageLocationId: "l2", warehouseId: "w2", warehouseIdentifier: "store", code: "S-01", quantity: 1 },
];

test("says where the stock is, with the warehouses' words and links to the locations", () => {
  render(
    <StockPlaceList
      locale="pt"
      places={places}
      unit="meter"
      warehouseName={(identifier) => ({ workshop: "Oficina", store: "Loja" })[identifier]!}
      locationHref={(place) => `/pt/stock/location/${place.code}`}
    />,
  );
  expect(screen.getByRole("link", { name: "Oficina · F-03" }).getAttribute("href")).toBe("/pt/stock/location/F-03");
  expect(screen.getByText("12,5 m")).toBeTruthy();
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
});

test("shows the identifiers without words or links, and says when there is none", () => {
  const { rerender } = render(<StockPlaceList locale="en" places={places} unit="piece" />);
  expect(screen.getByText("workshop · F-03")).toBeTruthy();
  expect(screen.getByText("1 piece")).toBeTruthy();
  rerender(<StockPlaceList locale="en" places={[]} unit="piece" />);
  expect(screen.getByText("None in Stock")).toBeTruthy();
});
