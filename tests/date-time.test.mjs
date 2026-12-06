import test from "node:test";
import assert from "node:assert/strict";
import { formatKoreanDate, fromSeoulInput, toSeoulInput } from "../lib/polls.ts";

test("shared date display preserves Korean timezone and year/day boundaries", () => {
  assert.equal(formatKoreanDate("2026-12-06T12:00:00Z"), "2026. 12. 06. 21:00");
  assert.equal(formatKoreanDate("2026-12-31T15:10:00Z"), "2027. 01. 01. 00:10");
  assert.equal(formatKoreanDate("2026-12-06T21:00:00+09:00"), formatKoreanDate("2026-12-06T12:00:00Z"));
  assert.throws(() => formatKoreanDate("invalid"), RangeError);
});

test("optional Seoul inputs retain null/empty behavior and exact validation messages", () => {
  for (const value of ["", null, undefined]) assert.equal(fromSeoulInput(value), null);
  for (const value of [null, ""]) assert.equal(toSeoulInput(value), "");
  for (const value of [1, false, " 2026-12-06T21:00", "2026-12-06T21:00:00", "2026-12-06T21:00Z"]) {
    assert.throws(() => fromSeoulInput(value), { message: "날짜와 시간을 확인해주세요." });
  }
  for (const value of ["2026-02-29T09:00", "2026-12-06T24:00", "2026-13-01T09:00"]) {
    assert.throws(() => fromSeoulInput(value), { message: "올바른 날짜와 시간을 입력해주세요." });
  }
  assert.equal(fromSeoulInput("2028-02-29T00:00"), "2028-02-28T15:00:00.000Z");
  assert.equal(toSeoulInput("2028-02-28T15:00:00.000Z"), "2028-02-29T00:00");
});
