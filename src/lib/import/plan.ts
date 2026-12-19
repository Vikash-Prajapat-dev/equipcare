/**
 * Pure matching of parsed rows against what the register already holds.
 */
import { serialKey, type AssetRecord, type Problem } from "./parse";

export interface Named {
  id: string;
  name: string;
  active: boolean;
}

export interface Existing {
  departments: (Named & { locations: Named[] })[];
  categories: Named[];
  vendors: Named[];
  assets: { tag: string; make: string; model: string; serial: string }[];
}

export interface ToCreate {
  departments: string[];
  locations: { department: string; name: string }[];
  categories: string[];
  vendors: string[];
}

export const nameKey = (name: string) => name.trim().toLowerCase();

/**
 * Lists what must be created and what blocks the import. An import only ever
 * adds assets: a tag or device already in the register is a problem.
 */
export function planImport(records: AssetRecord[], existing: Existing, createMissing: boolean) {
  const problems: Problem[] = [];
  const toCreate: ToCreate = { departments: [], locations: [], categories: [], vendors: [] };
  const planned = new Set<string>();

  const byName = <T extends Named>(list: T[]) => new Map(list.map((item) => [nameKey(item.name), item]));
  const departments = byName(existing.departments);
  const locations = new Map(existing.departments.map((d) => [nameKey(d.name), byName(d.locations)]));
  const categories = byName(existing.categories);
  const vendors = byName(existing.vendors);
  const tags = new Set(existing.assets.map((asset) => asset.tag.toUpperCase()));
  const serials = new Set(existing.assets.map(serialKey).filter((key) => key !== null));

  function check(line: number, column: string, value: string, found: Named | undefined, key: string, add: () => void) {
    if (found) {
      if (!found.active) problems.push({ line, column, code: "archived_value", value });
    } else if (!createMissing) {
      problems.push({ line, column, code: "unknown_value", value });
    } else if (!planned.has(key)) {
      planned.add(key);
      add();
    }
  }

  for (const r of records) {
    const dept = nameKey(r.department);
    check(r.line, "department", r.department, departments.get(dept), `d:${dept}`, () =>
      toCreate.departments.push(r.department),
    );
    const location = nameKey(r.location);
    check(r.line, "location", r.location, locations.get(dept)?.get(location), `l:${dept}\u0000${location}`, () =>
      toCreate.locations.push({ department: r.department, name: r.location }),
    );
    check(r.line, "category", r.category, categories.get(nameKey(r.category)), `c:${nameKey(r.category)}`, () =>
      toCreate.categories.push(r.category),
    );
    const vendor = r.vendor;
    if (vendor) {
      check(r.line, "vendor", vendor, vendors.get(nameKey(vendor)), `v:${nameKey(vendor)}`, () =>
        toCreate.vendors.push(vendor),
      );
    }

    if (r.tag && tags.has(r.tag)) {
      problems.push({ line: r.line, column: "tag", code: "duplicate_tag", value: r.tag });
    }
    const serial = serialKey(r);
    if (serial && serials.has(serial)) {
      problems.push({ line: r.line, column: "serial", code: "duplicate_serial", value: r.serial });
    }
  }

  return { problems, toCreate };
}

/** Hands out EQ-000123 style tags, skipping any already taken. */
export function tagGenerator(taken: Iterable<string>) {
  let highest = 0;
  for (const tag of taken) {
    const match = /^EQ-(\d{1,12})$/i.exec(tag);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return () => `EQ-${String(++highest).padStart(6, "0")}`;
}
