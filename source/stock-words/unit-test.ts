import { expect, test } from "vitest";
import {
  explainStockRefusal,
  formatQuantity,
  lineStateWords,
  numberLocale,
  numberWords,
  orderStateWords,
  say,
  scannerWords,
  STOCK_WORDS,
  tableWords,
  unitSuffix,
} from "@sharadox/stock-web-library/stock-words";

test("says every text in both languages, Title Case for labels", () => {
  expect(say(STOCK_WORDS.location.moveHere, "pt")).toBe("Mover para Aqui");
  for (const group of Object.values(STOCK_WORDS))
    for (const text of Object.values(group)) {
      expect(text.en.length).toBeGreaterThan(0);
      expect(text.pt.length).toBeGreaterThan(0);
    }
});

test("explains refusals, falling back to a generic sentence", () => {
  expect(explainStockRefusal({ reason: "stock-short" }, "en")).toBe("There isn't that much there.");
  expect(explainStockRefusal({ reason: "authorization" }, "pt")).toBe("Não resultou. Tente novamente.");
});

test("writes quantities with their units the reader's way", () => {
  expect(formatQuantity(12.5, "meter", "pt")).toBe("12,5 m");
  expect(formatQuantity(1234.5, "meter", "en")).toBe("1,234.5 m");
  expect(formatQuantity(2, "square-meter", "en")).toBe("2 m²");
  expect(formatQuantity(0.25, "kilogram", "en")).toBe("0.25 kg");
  expect(formatQuantity(1, "piece", "en")).toBe("1 piece");
  expect(formatQuantity(3, "piece", "en")).toBe("3 pieces");
  expect(formatQuantity(1, "piece", "pt")).toBe("1 peça");
  expect(formatQuantity(3, "piece", "pt")).toBe("3 peças");
  expect(unitSuffix("square-meter")).toBe("m²");
  expect(unitSuffix("piece")).toBeUndefined();
  expect(numberLocale("pt")).toBe("pt-PT");
});

test("gives states' words and the interface pieces' words", () => {
  expect(orderStateWords("partly-arrived", "en")).toBe("Partly Arrived");
  expect(lineStateWords("pending", "pt")).toBe("À Espera");
  expect(tableWords("pt").actions).toBe("Ações");
  expect(numberWords("en")).toEqual({ decrease: "Decrease", increase: "Increase" });
  expect(scannerWords("pt").start).toBe("Ligar Câmara");
});
