/**
 * Demo data: one invented hospital, 6 departments, 80 assets, 20 tickets and
 * maintenance schedules (some overdue). All names, makes and phones are made up.
 * It runs only on an empty database and never changes existing records.
 */
import { randomBytes } from "node:crypto";
import { AssetStatus, PrismaClient, RiskClass, TicketStatus, Urgency } from "@prisma/client";
import bcrypt from "bcryptjs";
import { addDays, addMonths, nextDue, toCalendarDate, type Interval } from "../src/lib/schedule";

const prisma = new PrismaClient();

const NOW = new Date();
const TODAY = toCalendarDate(NOW);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const ago = (ms: number) => new Date(NOW.getTime() - ms);
const rupees = (amount: number) => BigInt(amount) * 100n;

function pick<T>(items: readonly T[], index: number): T {
  const item = items[index % items.length];
  if (item === undefined) throw new Error("pick() from an empty list");
  return item;
}

const departments = [
  { name: "ICU", locations: ["ICU Bay A", "ICU Bay B"] },
  { name: "Emergency", locations: ["Triage", "Resuscitation Room"] },
  { name: "Operation Theatre", locations: ["OT 1", "OT 2"] },
  { name: "Radiology", locations: ["X-ray Room", "Ultrasound Room"] },
  { name: "General Ward", locations: ["Ward A", "Ward B"] },
  { name: "Laboratory & CSSD", locations: ["Main Lab", "Sterilisation Area"] },
];

const categories: {
  name: string;
  risk: RiskClass;
  pmDays: number;
  calDays: number | null;
  count: number;
  price: number;
  departments: number[];
}[] = [
  { name: "Ventilator", risk: "HIGH", pmDays: 90, calDays: 365, count: 10, price: 850_000, departments: [0, 0, 1] },
  { name: "Patient Monitor", risk: "HIGH", pmDays: 180, calDays: 365, count: 20, price: 120_000, departments: [0, 1, 2, 4] },
  { name: "Infusion Pump", risk: "MEDIUM", pmDays: 180, calDays: 365, count: 18, price: 45_000, departments: [0, 4, 2] },
  { name: "Defibrillator", risk: "HIGH", pmDays: 90, calDays: 180, count: 6, price: 260_000, departments: [1, 0, 2] },
  { name: "X-ray Machine", risk: "HIGH", pmDays: 180, calDays: 365, count: 4, price: 2_400_000, departments: [3] },
  { name: "Ultrasound Scanner", risk: "MEDIUM", pmDays: 180, calDays: null, count: 4, price: 1_300_000, departments: [3, 1] },
  { name: "Autoclave", risk: "MEDIUM", pmDays: 90, calDays: 180, count: 5, price: 320_000, departments: [5, 2] },
  { name: "Suction Machine", risk: "LOW", pmDays: 180, calDays: null, count: 8, price: 18_000, departments: [2, 4, 1] },
  { name: "Centrifuge", risk: "LOW", pmDays: 180, calDays: 365, count: 5, price: 65_000, departments: [5] },
];

const makes = ["Arogya Medtech", "Nirmaan Biomed", "Sanjeevani Devices", "Kaveri Instruments"];

const vendors = [
  { name: "Demo Biomedical Services", phone: "9000000101" },
  { name: "Sample MedEquip Traders", phone: "9000000102" },
  { name: "Example Calibration Lab", phone: "9000000103" },
];

const checklists = {
  PM: ["Clean and inspect body and cables", "Check power supply and battery", "Run functional self-test"],
  CALIBRATION: ["Compare against reference standard", "Record readings", "Attach calibration sticker"],
};

const problems = [
  "Does not power on",
  "Alarm keeps sounding",
  "Screen is blank",
  "Battery drains very fast",
  "Readings look wrong",
  "Making unusual noise",
  "Cable or probe damaged",
];

interface TicketPlan {
  asset: number; // index into the seeded assets
  openedDaysAgo: number;
  status: TicketStatus;
  urgency: Urgency;
  hoursToResolve?: number;
  takesAssetDown?: AssetStatus;
}

// Assets 0 and 30 fail three times within 90 days (repeat failures).
const ticketPlans: TicketPlan[] = [
  { asset: 0, openedDaysAgo: 80, status: "CLOSED", urgency: "HIGH", hoursToResolve: 30, takesAssetDown: "UNDER_REPAIR" },
  { asset: 30, openedDaysAgo: 75, status: "CLOSED", urgency: "NORMAL", hoursToResolve: 52, takesAssetDown: "UNDER_REPAIR" },
  { asset: 12, openedDaysAgo: 64, status: "CLOSED", urgency: "LOW", hoursToResolve: 6 },
  { asset: 0, openedDaysAgo: 48, status: "CLOSED", urgency: "CRITICAL", hoursToResolve: 20, takesAssetDown: "OUT_OF_SERVICE" },
  { asset: 55, openedDaysAgo: 40, status: "CLOSED", urgency: "NORMAL", hoursToResolve: 96, takesAssetDown: "UNDER_REPAIR" },
  { asset: 30, openedDaysAgo: 33, status: "CLOSED", urgency: "HIGH", hoursToResolve: 26, takesAssetDown: "UNDER_REPAIR" },
  { asset: 61, openedDaysAgo: 27, status: "CLOSED", urgency: "NORMAL", hoursToResolve: 70, takesAssetDown: "UNDER_REPAIR" },
  { asset: 17, openedDaysAgo: 21, status: "CLOSED", urgency: "LOW", hoursToResolve: 5 },
  { asset: 0, openedDaysAgo: 14, status: "RESOLVED", urgency: "HIGH", hoursToResolve: 40, takesAssetDown: "UNDER_REPAIR" },
  { asset: 30, openedDaysAgo: 10, status: "RESOLVED", urgency: "HIGH", hoursToResolve: 18, takesAssetDown: "UNDER_REPAIR" },
  { asset: 48, openedDaysAgo: 8, status: "RESOLVED", urgency: "NORMAL", hoursToResolve: 25, takesAssetDown: "UNDER_REPAIR" },
  { asset: 66, openedDaysAgo: 7, status: "WAITING_PARTS", urgency: "HIGH", takesAssetDown: "OUT_OF_SERVICE" },
  { asset: 5, openedDaysAgo: 6, status: "WAITING_PARTS", urgency: "NORMAL", takesAssetDown: "UNDER_REPAIR" },
  { asset: 22, openedDaysAgo: 4, status: "IN_PROGRESS", urgency: "CRITICAL", takesAssetDown: "UNDER_REPAIR" },
  { asset: 40, openedDaysAgo: 3, status: "IN_PROGRESS", urgency: "NORMAL", takesAssetDown: "UNDER_REPAIR" },
  { asset: 71, openedDaysAgo: 3, status: "ASSIGNED", urgency: "NORMAL" },
  { asset: 9, openedDaysAgo: 2, status: "ASSIGNED", urgency: "LOW" },
  { asset: 35, openedDaysAgo: 1, status: "OPEN", urgency: "HIGH" },
  { asset: 52, openedDaysAgo: 0.3, status: "OPEN", urgency: "NORMAL" },
  { asset: 76, openedDaysAgo: 0.1, status: "OPEN", urgency: "LOW" },
];

// The order a ticket passes through on the way to each status.
const statusPath: Record<TicketStatus, TicketStatus[]> = {
  OPEN: ["OPEN"],
  ASSIGNED: ["OPEN", "ASSIGNED"],
  IN_PROGRESS: ["OPEN", "ASSIGNED", "IN_PROGRESS"],
  WAITING_PARTS: ["OPEN", "ASSIGNED", "IN_PROGRESS", "WAITING_PARTS"],
  RESOLVED: ["OPEN", "ASSIGNED", "IN_PROGRESS", "RESOLVED"],
  CLOSED: ["OPEN", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED"],
};

async function main() {
  if ((await prisma.hospital.count()) > 0) {
    console.log("The database already has data, so the seed changed nothing.");
    return;
  }

  // No built-in default password: use SEED_PASSWORD or generate one.
  const password = process.env.SEED_PASSWORD || randomBytes(9).toString("base64url");
  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.$transaction(
    async (tx) => {
      await tx.hospital.create({ data: { name: "Demo General Hospital", settings: { demo: true } } });

      const departmentRows = [];
      for (const department of departments) {
        departmentRows.push(
          await tx.department.create({
            data: {
              name: department.name,
              locations: { create: department.locations.map((name) => ({ name })) },
            },
            include: { locations: true },
          }),
        );
      }

      await tx.user.create({
        data: { name: "Demo Admin", phone: "9000000001", role: "ADMIN", passwordHash },
      });
      const engineer = await tx.user.create({
        data: { name: "Demo Engineer", phone: "9000000002", role: "ENGINEER", passwordHash },
      });
      await tx.user.create({
        data: {
          name: "Demo ICU Head",
          phone: "9000000003",
          role: "HOD",
          departmentId: pick(departmentRows, 0).id,
          passwordHash,
        },
      });

      const vendorRows = [];
      for (const vendor of vendors) vendorRows.push(await tx.vendor.create({ data: vendor }));

      // Assets and their schedules
      const assets: { id: string }[] = [];
      let scheduleCount = 0;
      for (const spec of categories) {
        const category = await tx.category.create({
          data: {
            name: spec.name,
            riskClass: spec.risk,
            defaultPmDays: spec.pmDays,
            defaultCalDays: spec.calDays,
          },
        });

        for (let unit = 0; unit < spec.count; unit++) {
          const n = assets.length;
          const department = pick(departmentRows, pick(spec.departments, unit));
          const purchaseDate = addDays(TODAY, -(200 + ((n * 137) % 2800)));
          // Every ninth asset has a warranty ending in the next 90 days.
          const warrantyEnd = n % 9 === 0 ? addDays(TODAY, 10 + (n % 80)) : addMonths(purchaseDate, 24);
          const decommissioned = n === 79;

          const asset = await tx.asset.create({
            data: {
              tag: `EQ-${String(n + 1).padStart(6, "0")}`,
              name: `${spec.name} ${unit + 1}`,
              make: pick(makes, n),
              model: `${spec.name.slice(0, 2).toUpperCase()}-${100 + (n % 5) * 10}`,
              serial: `SN-DEMO-${String(10_000 + n)}`,
              categoryId: category.id,
              departmentId: department.id,
              locationId: pick(department.locations, unit).id,
              vendorId: pick(vendorRows, n).id,
              purchaseDate,
              costPaise: rupees(spec.price + (n % 7) * 1000),
              warrantyEnd,
              amcEnd: warrantyEnd < TODAY ? addDays(TODAY, -20 + ((n * 23) % 380)) : null,
              riskClass: spec.risk,
              status: decommissioned ? "DECOMMISSIONED" : "IN_SERVICE",
              createdAt: ago(120 * DAY),
            },
          });
          assets.push(asset);
          if (decommissioned) continue;

          const plans = [
            { kind: "PM" as const, days: spec.pmDays },
            ...(spec.calDays ? [{ kind: "CALIBRATION" as const, days: spec.calDays }] : []),
          ];
          for (const [offset, plan] of plans.entries()) {
            const interval: Interval = { value: plan.days, unit: "DAYS" };
            // About one schedule in seven was last done too long ago.
            const overdue = (n + offset * 3) % 7 === 0;
            const age = overdue ? plan.days + 3 + (n % 25) : 1 + ((n * 13 + offset) % (plan.days - 1));
            const lastDone = addDays(TODAY, -age);
            const schedule = await tx.schedule.create({
              data: {
                assetId: asset.id,
                kind: plan.kind,
                intervalValue: interval.value,
                intervalUnit: interval.unit,
                checklist: checklists[plan.kind],
                lastDone,
                nextDue: nextDue(lastDone, interval),
              },
            });
            scheduleCount++;
            await tx.workOrder.create({
              data: {
                assetId: asset.id,
                scheduleId: schedule.id,
                kind: plan.kind,
                doneById: engineer.id,
                doneAt: new Date(lastDone.getTime() + 5 * HOUR),
                checklistResult: checklists[plan.kind].map((item) => ({ item, ok: true })),
                notes: "Demo record",
              },
            });
          }
        }
      }

      // Tickets, oldest first so ticket numbers follow time
      for (const [i, plan] of ticketPlans.entries()) {
        const asset = pick(assets, plan.asset);
        const openedAt = ago(plan.openedDaysAgo * DAY);
        const elapsed = NOW.getTime() - openedAt.getTime();
        const at = (ms: number) => new Date(openedAt.getTime() + ms);

        const resolvedAt = plan.hoursToResolve ? at(plan.hoursToResolve * HOUR) : null;
        const closedAt = plan.status === "CLOSED" && resolvedAt ? new Date(resolvedAt.getTime() + 2 * HOUR) : null;
        const path = statusPath[plan.status];

        const ticket = await tx.ticket.create({
          data: {
            assetId: asset.id,
            reporterName: `Demo Staff ${(i % 6) + 1}`,
            reporterPhone: `90000002${String(i).padStart(2, "0")}`,
            problem: pick(problems, i),
            urgency: plan.urgency,
            status: plan.status,
            downStatus: resolvedAt ? null : (plan.takesAssetDown ?? null),
            assignedToId: plan.status === "OPEN" ? null : engineer.id,
            openedAt,
            resolvedAt,
            closedAt,
            resolution: resolvedAt ? "Fault fixed and device tested" : null,
            events: {
              create: path.map((toStatus, step) => {
                let when = at((Math.min(elapsed, (plan.hoursToResolve ?? 24) * HOUR) * step) / path.length);
                if (toStatus === "RESOLVED" && resolvedAt) when = resolvedAt;
                if (toStatus === "CLOSED" && closedAt) when = closedAt;
                return {
                  fromStatus: path[step - 1] ?? null,
                  toStatus,
                  actorUserId: step === 0 ? null : engineer.id,
                  at: when,
                };
              }),
            },
          },
        });

        if (plan.takesAssetDown) {
          await tx.statusPeriod.create({
            data: { assetId: asset.id, status: plan.takesAssetDown, fromAt: openedAt, toAt: resolvedAt },
          });
          if (!resolvedAt) {
            await tx.asset.update({ where: { id: asset.id }, data: { status: plan.takesAssetDown } });
          }
        }

        if (resolvedAt) {
          const partCost = rupees(400 + (i % 5) * 650);
          await tx.workOrder.create({
            data: {
              assetId: asset.id,
              ticketId: ticket.id,
              kind: "REPAIR",
              doneById: engineer.id,
              doneAt: resolvedAt,
              costPaise: rupees(500) + partCost,
              notes: "Demo repair",
              parts: { create: [{ name: "Replacement part", qty: 1, costPaise: partCost }] },
            },
          });
        }
      }

      console.log(
        `Seeded ${departmentRows.length} departments, ${assets.length} assets, ` +
          `${ticketPlans.length} tickets and ${scheduleCount} schedules.`,
      );
    },
    { maxWait: 10_000, timeout: 120_000 },
  );

  console.log("Demo logins (log in at /login):");
  console.log("  Admin 9000000001 | Engineer 9000000002 | ICU head 9000000003");
  console.log(
    process.env.SEED_PASSWORD
      ? "  Password: the value of SEED_PASSWORD"
      : `  Password (shown only now): ${password}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
