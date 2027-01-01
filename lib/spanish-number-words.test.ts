import assert from "node:assert/strict"
import { test } from "node:test"
import { formatLegalDate, formatPesos, pesosInWords } from "./spanish-number-words"

test("amounts in words follow Spanish grammar", () => {
  const expected: [number, string][] = [
    [0, "cero pesos"],
    [1, "un peso"],
    [21, "veintiún pesos"],
    [1000, "mil pesos"],
    [100000, "cien mil pesos"],
    [121000, "ciento veintiún mil pesos"],
    [131000, "ciento treinta y un mil pesos"],
    [355000, "trescientos cincuenta y cinco mil pesos"],
    [415000, "cuatrocientos quince mil pesos"],
    [580000, "quinientos ochenta mil pesos"],
    [1000000, "un millón de pesos"],
    [1016022, "un millón dieciséis mil veintidós pesos"],
    [21000000, "veintiún millones de pesos"],
  ]
  for (const [value, words] of expected) assert.equal(pesosInWords(value), words)
})

test("legal prices and dates", () => {
  assert.equal(formatPesos(430000), "$430.000")
  assert.equal(formatPesos(1016022), "$1.016.022")
  assert.equal(formatLegalDate("2026-09-01"), "01 de septiembre de 2026")
})
