import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

const body = (rows: (string | number | null)[][]) => toCsv(["a", "b"], rows).replace("\uFEFFa,b\r\n", "");

describe("toCsv", () => {
  it("starts with a byte-order mark so Excel reads Hindi", () => {
    expect(toCsv(["a"], [])).toBe("\uFEFFa\r\n");
  });

  it("quotes commas, quotes and line breaks", () => {
    expect(body([['say "hi", now', "two\nlines"]])).toBe('"say ""hi"", now","two\nlines"\r\n');
  });

  it("stops a cell from being run as a spreadsheet formula", () => {
    expect(body([["=1+1", "@cmd"]])).toBe("'=1+1,'@cmd\r\n");
    expect(body([["+91", "-2"]])).toBe("'+91,'-2\r\n");
  });

  it("leaves numbers and empty values alone", () => {
    expect(body([[-5, null]])).toBe("-5,\r\n");
  });
});
