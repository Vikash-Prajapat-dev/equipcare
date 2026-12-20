/** Every private route, for every role (SPEC.md section 10). */
import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUser = vi.fn();
const work = vi.fn();
const nothing = vi.fn(async () => null);

vi.mock("@/lib/session", () => ({ getCurrentUser }));
vi.mock("@/lib/import/run", () => ({ importAssets: work, MAX_BYTES: 2 * 1024 * 1024 }));
vi.mock("@/lib/db", () => ({
  db: {
    asset: { count: vi.fn(async () => 0), findMany: vi.fn(async () => []), findFirst: nothing, findUnique: nothing },
    ticket: { count: vi.fn(async () => 0), findMany: vi.fn(async () => []), findFirst: nothing },
    schedule: { count: vi.fn(async () => 0), findMany: vi.fn(async () => []) },
    workOrder: { findFirst: nothing },
    user: { findUnique: nothing },
    auditLog: { create: vi.fn(async () => ({})) },
  },
}));
vi.mock("@/lib/assets", async (original) => ({
  ...(await original<object>()),
  createAsset: work,
  updateAsset: work,
  setAssetPhoto: work,
}));
vi.mock("@/lib/maintenance", async (original) => ({
  ...(await original<object>()),
  createSchedule: work,
  createCategorySchedules: work,
  logWork: work,
}));
vi.mock("@/lib/report-service", async (original) => ({
  ...(await original<object>()),
  uptimeReport: vi.fn(async () => ({ assets: [] })),
  repeatReport: vi.fn(async () => []),
  costReport: vi.fn(async () => []),
  dueReport: vi.fn(async () => ({ overdue: [], replacement: [] })),
}));
vi.mock("@/lib/ticket-service",async (original) => ({ ...(await original<object>()), updateTicket: work }));

const assets = await import("./assets/route");
const importCsv = await import("./assets/import/route");
const template = await import("./assets/import/template/route");
const photo = await import("./assets/[id]/photo/route");
const tickets = await import("./tickets/route");
const uploads = await import("./uploads/[name]/route");

const request = (method: string, body?: object) =>
  new Request("http://hospital.test/api", {
    method,
    headers: { host: "hospital.test", "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });

const context = <T>(params: T) => ({ params: Promise.resolve(params) });

const schedules = await import("./schedules/route");
const workOrders = await import("./work-orders/route");

const reports = await import("./reports/[report]/route");
const assetExport = await import("./export/assets.csv/route");
const userExport = await import("./export/users/[id]/route");

/** name, call, roles allowed */
const routes: [string, () => Promise<Response>, string[]][] = [
  ["GET assets", () => assets.GET(request("GET")), ["ADMIN", "ENGINEER", "HOD"]],
  ["POST assets", () => assets.POST(request("POST", {})), ["ADMIN", "ENGINEER"]],
  ["PATCH assets", () => assets.PATCH(request("PATCH", { id: "a1" })), ["ADMIN", "ENGINEER"]],
  ["POST asset photo", () => photo.POST(request("POST"), context({ id: "a1" })), ["ADMIN", "ENGINEER"]],
  ["GET tickets", () => tickets.GET(request("GET")), ["ADMIN", "ENGINEER", "HOD"]],
  ["PATCH tickets", () => tickets.PATCH(request("PATCH", {})), ["ADMIN", "ENGINEER"]],
  ["GET schedules", () => schedules.GET(request("GET")), ["ADMIN", "ENGINEER"]],
  ["POST schedules", () => schedules.POST(request("POST", {})), ["ADMIN", "ENGINEER"]],
  ["POST work order", () => workOrders.POST(request("POST", {})), ["ADMIN", "ENGINEER"]],
  ...["uptime", "repeat-failures", "due", "cost"].map((report): (typeof routes)[number] => [
    `GET report ${report}`,
    () => reports.GET(request("GET"), context({ report })),
    ["ADMIN", "ENGINEER", "HOD"],
  ]),
  ["POST asset import", () => importCsv.POST(request("POST", {})), ["ADMIN"]],
  ["GET import template", () => template.GET(), ["ADMIN"]],
  ["GET assets.csv", () => assetExport.GET(request("GET")), ["ADMIN"]],
  ["GET user export", () => userExport.GET(request("GET"), context({ id: "u2" })), ["ADMIN"]],
  ["GET upload",() =>uploads.GET(request("GET"), context({ name: "x.jpg" })), ["ADMIN", "ENGINEER", "HOD"]],
];

beforeEach(() => {
  vi.clearAllMocks();
  work.mockResolvedValue({ id: "a1", tag: "EQ-000001" });
});

describe.each(routes)("%s", (_name, call, allowed) => {
  it("answers 401 without a login", async () => {
    getCurrentUser.mockResolvedValue(null);
    expect((await call()).status).toBe(401);
    expect(work).not.toHaveBeenCalled();
  });

  it.each(["ADMIN", "ENGINEER", "HOD"])("applies the rule for %s", async (role) => {
    getCurrentUser.mockResolvedValue({ id: "u1", role, departmentId: "d1" });
    const { status } = await call();
    if (allowed.includes(role)) {
      expect([401, 403]).not.toContain(status);
    } else {
      expect(status).toBe(403);
      expect(work).not.toHaveBeenCalled();
    }
  });
});
