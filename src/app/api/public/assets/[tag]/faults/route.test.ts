import { beforeEach, describe, expect, it, vi } from "vitest";

const reportFault = vi.fn();
const findUnique = vi.fn();
const savePhoto = vi.fn();

vi.mock("@/lib/db", () => ({ db: { asset: { findUnique } } }));
vi.mock("@/lib/session", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/uploads", async (original) => ({ ...(await original<object>()), savePhoto }));
vi.mock("@/lib/ticket-service", async (original) => ({ ...(await original<object>()), reportFault }));

const { POST } = await import("./route");

let address = 0;
const nextAddress = () => `10.0.0.${++address}`;

function report(body: object, ip = nextAddress(), headers: Record<string, string> = {}, tag = "EQ-000001") {
  const text = JSON.stringify(body);
  return POST(
    new Request(`http://hospital.test/api/public/assets/${tag}/faults`, {
      method: "POST",
      body: text,
      headers: {
        host: "hospital.test",
        "content-type": "application/json",
        "content-length": String(Buffer.byteLength(text)),
        "x-forwarded-for": ip,
        ...headers,
      },
    }),
    { params: Promise.resolve({ tag }) },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  findUnique.mockResolvedValue({ status: "IN_SERVICE" });
  reportFault.mockResolvedValue({ number: 7 });
});

describe("public fault report", () => {
  it("needs no login and returns only the ticket number", async () => {
    const response = await report({ problem: "Does not power on" });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ticket: { number: 7 } });
  });

  it("counts each device separately, so one broken ward can report them all", async () => {
    const ip = nextAddress();
    for (let i = 0; i < 5; i++) await report({ problem: "Broken" }, ip);
    expect((await report({ problem: "Broken" }, ip)).status).toBe(429);
    expect((await report({ problem: "Broken" }, ip, {}, "EQ-000002")).status).toBe(201);
  });

  it("does not count reports about equipment that does not exist", async () => {
    const ip = nextAddress();
    findUnique.mockResolvedValue(null);
    for (let i = 0; i < 150; i++) await report({ problem: "Broken" }, ip, {}, `NO-${i}`);
    findUnique.mockResolvedValue({ status: "IN_SERVICE" });
    expect((await report({ problem: "Broken" }, nextAddress())).status).toBe(201);
  });

  it("allows 5 reports an hour from one address for a device, then answers 429", async () => {
    const ip = nextAddress();
    for (let i = 0; i < 5; i++) expect((await report({ problem: "Broken" }, ip)).status).toBe(201);
    const sixth = await report({ problem: "Broken" }, ip);
    expect(sixth.status).toBe(429);
    expect(await sixth.json()).toMatchObject({ error: { code: "REPORT_LIMIT" } });
    expect(reportFault).toHaveBeenCalledTimes(5);
    expect((await report({ problem: "Broken" })).status).toBe(201);
  });

  it("refuses a report that says nothing", async () => {
    expect((await report({ problem: " " })).status).toBe(400);
    expect((await report({ problem: "Broken", urgency: "PANIC" })).status).toBe(400);
    expect(reportFault).not.toHaveBeenCalled();
  });

  it("refuses unknown and decommissioned equipment", async () => {
    findUnique.mockResolvedValueOnce(null);
    expect((await report({ problem: "Broken" })).status).toBe(404);
    findUnique.mockResolvedValueOnce({ status: "DECOMMISSIONED" });
    expect((await report({ problem: "Broken" })).status).toBe(409);
    expect(reportFault).not.toHaveBeenCalled();
  });

  it("refuses a request from another site", async () => {
    const response = await report({ problem: "Broken" }, nextAddress(), { origin: "http://elsewhere.test" });
    expect(response.status).toBe(403);
  });

  it("refuses an oversized body before reading it", async () => {
    const response = await report({ problem: "Broken" }, nextAddress(), { "content-length": "20000000" });
    expect(response.status).toBe(400);
  });
});
