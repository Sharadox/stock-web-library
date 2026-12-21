import { expect, test, vi } from "vitest";
import { createLabelCode, LABEL_CODE } from "@sharadox/stock-web-library/label-code-create";

test("makes 8 random characters of Crockford's base 32, never I, L, O or U", () => {
  const codes = new Set(Array.from({ length: 200 }, () => createLabelCode()));
  expect(codes.size).toBe(200);
  for (const code of codes) expect(code).toMatch(LABEL_CODE);
  expect(LABEL_CODE.test("ILOU0000")).toBe(false);
});

test("draws from the random source it is given", () => {
  const random = vi.fn((bytes: Uint8Array) => bytes.fill(31));
  expect(createLabelCode(random)).toBe("ZZZZZZZZ");
  expect(createLabelCode((bytes) => bytes.fill(0))).toBe("00000000");
});
