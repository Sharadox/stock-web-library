// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { LabelSheet, LABELS_PER_SHEET } from "@sharadox/stock-web-library/label-sheet";

afterEach(cleanup);

const label = (index: number) => ({
  key: `k${index}`,
  address: `https://platform.example.com/s/CODE${index}`,
  title: `F-${index}`,
  subtitle: index % 2 ? "Workshop" : undefined,
  code: index % 3 ? `CODE${index}` : undefined,
});

test("lays labels out on A4 sheets of 24, each with its QR code and words, and prints them", () => {
  const print = vi.fn();
  window.print = print;
  render(
    <LabelSheet
      locale="en"
      title="Labels · Workshop"
      labels={Array.from({ length: 30 }, (_, index) => label(index))}
    />,
  );
  expect(LABELS_PER_SHEET).toBe(24);
  expect(screen.getByRole("heading", { name: "Labels · Workshop" })).toBeTruthy();
  expect(screen.getByRole("region", { name: "Labels 1" }).children).toHaveLength(24);
  expect(screen.getByRole("region", { name: "Labels 2" }).children).toHaveLength(6);
  expect(screen.getByText("F-1")).toBeTruthy();
  expect(screen.getAllByText("Workshop")).toHaveLength(15);
  expect(screen.getByText("CODE1")).toBeTruthy();
  expect(screen.getAllByRole("img", { name: "F-0" })).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Print" }));
  expect(print).toHaveBeenCalled();
});

test("has nothing to print without labels", () => {
  render(<LabelSheet locale="pt" labels={[]} />);
  expect((screen.getByRole("button", { name: "Imprimir" }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.queryByRole("heading")).toBeNull();
});
