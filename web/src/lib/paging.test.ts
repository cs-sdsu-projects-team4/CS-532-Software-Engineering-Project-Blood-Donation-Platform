import { describe, expect, it } from "vitest";

import { PAGE_SIZE, pageQuery } from "./paging";

describe("pageQuery", () => {
  it("returns an empty string when no options are given", () => {
    expect(pageQuery()).toBe("");
  });

  it("returns an empty string for an empty options object", () => {
    expect(pageQuery({})).toBe("");
  });

  it("serialises limit only", () => {
    expect(pageQuery({ limit: 10 })).toBe("?limit=10");
  });

  it("serialises offset only", () => {
    expect(pageQuery({ offset: 20 })).toBe("?offset=20");
  });

  it("serialises limit and offset together", () => {
    expect(pageQuery({ limit: 10, offset: 30 })).toBe("?limit=10&offset=30");
  });

  it("treats offset 0 as present (not omitted)", () => {
    // Guards the `!= null` check against a falsy-but-valid zero.
    expect(pageQuery({ offset: 0 })).toBe("?offset=0");
  });

  it("builds a query for a typical page using PAGE_SIZE", () => {
    const page = 2;
    expect(pageQuery({ limit: PAGE_SIZE, offset: page * PAGE_SIZE })).toBe(
      "?limit=10&offset=20",
    );
  });
});
