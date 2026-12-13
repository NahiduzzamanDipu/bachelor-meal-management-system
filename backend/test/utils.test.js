import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  addDaysUtc,
  endOfMonthUtc,
  parseYearMonth,
  startOfDayUtc,
  startOfMonthUtc
} from "../src/utils/dates.js";
import { ApiError } from "../src/utils/apiError.js";

import { toCsv } from "../src/utils/csv.js";
import { round2 } from "../src/utils/calc.js";

describe("dates utils", () => {
  it("normalizes valid dates to UTC start of day", () => {
    const d = startOfDayUtc("2026-04-18T17:45:12.123Z");
    assert.equal(d.toISOString(), "2026-04-18T00:00:00.000Z");
  });

  it("throws ApiError 400 on invalid dates", () => {
    for (const bad of ["", "not-a-date", null, undefined, false]) {
      assert.throws(
        () => startOfDayUtc(bad),
        (err) => err instanceof ApiError && err.statusCode === 400
      );
    }
  });

  it("adds days in UTC and rejects non-finite offsets", () => {
    const next = addDaysUtc("2026-01-31", 1);
    assert.equal(next.toISOString(), "2026-02-01T00:00:00.000Z");

    assert.throws(
      () => addDaysUtc("2026-01-31", "nope"),
      (err) => err instanceof ApiError && err.statusCode === 400
    );
  });

  it("computes UTC month boundaries accurately including leap years", () => {
    assert.equal(startOfMonthUtc(2024, 1).toISOString(), "2024-02-01T00:00:00.000Z");
    assert.equal(endOfMonthUtc(2024, 1).toISOString(), "2024-02-29T23:59:59.999Z");
    assert.equal(endOfMonthUtc(2025, 1).toISOString(), "2025-02-28T23:59:59.999Z");
  });

  it("parses valid year/month and rejects malformed or out-of-range values", () => {
    assert.deepEqual(parseYearMonth({ year: "2026", month: "12" }), {
      year: 2026,
      monthIndex0: 11
    });
    assert.equal(parseYearMonth({ year: "", month: "12" }), null);
    assert.equal(parseYearMonth({ year: "2026", month: "0" }), null);
    assert.equal(parseYearMonth({ year: "2026", month: "13" }), null);
    assert.equal(parseYearMonth({ year: "2026.5", month: "5" }), null);
    assert.equal(parseYearMonth({ year: "1800", month: "5" }), null);
    assert.equal(parseYearMonth(null), null);
  });
});

describe("csv and calc utils", () => {
  it("escapes commas, quotes, CRLF, and neutralizes formula injection in strings", () => {
    const out = toCsv({
      headers: ["Name", "Amount", "Note"],
      rows: [
        ['Alice, "Admin"', -12.5, "=SUM(A1:A2)"],
        ["+cmd", 0, "line1\r\nline2"],
        [null, undefined, "@user"]
      ]
    });

    assert.equal(
      out,
      [
        "Name,Amount,Note",
        '"Alice, ""Admin""",-12.5,\'=SUM(A1:A2)',
        '\'+cmd,0,"line1\r\nline2"',
        ",,'@user",
        ""
      ].join("\n")
    );
  });

  it("rounds numbers cleanly to 2 decimal places", () => {
    assert.equal(round2(1.005), 1.01);
    assert.equal(round2(42.1234), 42.12);
    assert.equal(round2("19.999"), 20);
  });
});
