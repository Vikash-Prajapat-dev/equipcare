import Papa from "papaparse";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { parseRows, type Problem } from "./parse";
import { nameKey, planImport, tagGenerator, type ToCreate } from "./plan";

export const MAX_BYTES = 2 * 1024 * 1024;
const MAX_REPORTED = 100;

export interface ImportReport {
  committed: boolean;
  rows: number;
  problemCount: number;
  problems: Problem[];
  toCreate: ToCreate;
  withoutSerial: number;
}

const nothing = (): ToCreate => ({ departments: [], locations: [], categories: [], vendors: [] });

function failed(problems: Problem[]): ImportReport {
  return {
    committed: false,
    rows: 0,
    problemCount: problems.length,
    problems: problems.slice(0, MAX_REPORTED),
    toCreate: nothing(),
    withoutSerial: 0,
  };
}

/** Reads CSV bytes into rows. Null when this is not a UTF-8 CSV file. */
export function readCsv(bytes: Uint8Array): string[][] | null {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
  // An .xlsx file is a zip archive and starts with "PK".
  if (text.startsWith("PK\u0003\u0004") || text.includes("\u0000")) return null;
  const parsed = Papa.parse<string[]>(text, { delimiter: "" });
  return parsed.errors.some((e) => e.type === "Quotes") ? null : parsed.data;
}

/**
 * Checks a file and, when `commit` is set and nothing is wrong, adds every row.
 * All or nothing: one bad row imports none.
 */
export async function importAssets(
  bytes: Uint8Array,
  options: { commit: boolean; createMissing: boolean; actorId: string; ip: string | null },
): Promise<ImportReport> {
  const rows = readCsv(bytes);
  if (!rows) return failed([{ code: "bad_csv" }]);
  const { records, problems } = parseRows(rows);
  if (records.length === 0) return failed(problems);

  return db.$transaction(
    async (tx) => {
      // One import at a time, so two cannot hand out the same tag.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(727001)`;

      const select = { id: true, name: true, active: true } as const;
      const existing = {
        departments: await tx.department.findMany({ select: { ...select, locations: { select } } }),
        categories: await tx.category.findMany({ select: { ...select, riskClass: true } }),
        vendors: await tx.vendor.findMany({ select }),
        assets: await tx.asset.findMany({ select: { tag: true, make: true, model: true, serial: true } }),
      };
      const plan = planImport(records, existing, options.createMissing);
      const all = [...problems, ...plan.problems].sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
      const report: ImportReport = {
        committed: false,
        rows: records.length,
        problemCount: all.length,
        problems: all.slice(0, MAX_REPORTED),
        toCreate: plan.toCreate,
        withoutSerial: records.filter((r) => !r.serial && !r.tag).length,
      };
      if (!options.commit || all.length > 0) return report;

      const departments = new Map(existing.departments.map((d) => [nameKey(d.name), d.id]));
      const locations = new Map(
        existing.departments.flatMap((d) => d.locations.map((l) => [`${d.id}\u0000${nameKey(l.name)}`, l.id])),
      );
      const categories = new Map(existing.categories.map((c) => [nameKey(c.name), { id: c.id, risk: c.riskClass }]));
      const vendors = new Map(existing.vendors.map((v) => [nameKey(v.name), v.id]));

      for (const name of plan.toCreate.departments) {
        departments.set(nameKey(name), (await tx.department.create({ data: { name } })).id);
      }
      for (const { department, name } of plan.toCreate.locations) {
        const departmentId = departments.get(nameKey(department))!;
        const created = await tx.location.create({ data: { name, departmentId } });
        locations.set(`${departmentId}\u0000${nameKey(name)}`, created.id);
      }
      for (const name of plan.toCreate.categories) {
        // A new category takes its risk class from the first row that states one.
        const risk =
          records.find((r) => nameKey(r.category) === nameKey(name) && r.riskClass)?.riskClass ?? "MEDIUM";
        const created = await tx.category.create({ data: { name, riskClass: risk } });
        categories.set(nameKey(name), { id: created.id, risk });
      }
      for (const name of plan.toCreate.vendors) {
        vendors.set(nameKey(name), (await tx.vendor.create({ data: { name, phone: "" } })).id);
      }

      const nextTag = tagGenerator([
        ...existing.assets.map((a) => a.tag),
        ...records.flatMap((r) => (r.tag ? [r.tag] : [])),
      ]);
      const assets = await tx.asset.createManyAndReturn({
        data: records.map((r) => {
          const departmentId = departments.get(nameKey(r.department))!;
          const category = categories.get(nameKey(r.category))!;
          return {
            tag: r.tag ?? nextTag(),
            name: r.name,
            make: r.make,
            model: r.model,
            serial: r.serial,
            categoryId: category.id,
            departmentId,
            locationId: locations.get(`${departmentId}\u0000${nameKey(r.location)}`)!,
            vendorId: r.vendor ? vendors.get(nameKey(r.vendor))! : null,
            purchaseDate: r.purchaseDate,
            costPaise: r.costPaise,
            warrantyEnd: r.warrantyEnd,
            amcEnd: r.amcEnd,
            riskClass: r.riskClass ?? category.risk,
            status: r.status,
          };
        }),
        select: { id: true, status: true },
      });

      // A device imported as broken starts its downtime now.
      const down = assets.filter((a) => a.status === "UNDER_REPAIR" || a.status === "OUT_OF_SERVICE");
      const fromAt = new Date();
      await tx.statusPeriod.createMany({
        data: down.map((a) => ({ assetId: a.id, status: a.status, fromAt })),
      });

      await audit(tx, {
        actorUserId: options.actorId,
        action: "assets.import",
        entity: "asset",
        entityId: "bulk",
        ip: options.ip,
        meta: { assets: assets.length },
      });
      return { ...report, committed: true };
    },
    { maxWait: 10_000, timeout: 60_000 },
  );
}
