import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUser = vi.fn();
const importAssets = vi.fn();

vi.mock("@/lib/session", () => ({ getCurrentUser }));
vi.mock("@/lib/import/run", () => ({ importAssets, MAX_BYTES: 100 }));

const { POST } = await import("./route");
const template = await import("./template/route");

function upload(fields: Record<string, string> = {}, headers: Record<string, string> = {}, content = "name\nx") {
  const form = new FormData();
  form.set("file", new File([content], "a.csv"));
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return new Request("http://hospital.test/api/assets/import", {
    method: "POST",
    body: form,
    headers: { host: "hospital.test", ...headers },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  getCurrentUser.mockResolvedValue({ id: "u1", role: "ADMIN" });
  importAssets.mockResolvedValue({ committed: false });
});

describe("asset import API", () => {
  it("answers 401 without a login", async () => {
    getCurrentUser.mockResolvedValue(null);
    expect((await POST(upload())).status).toBe(401);
    expect((await template.GET()).status).toBe(401);
    expect(importAssets).not.toHaveBeenCalled();
  });

  it.each(["ENGINEER", "HOD"])("answers 403 to %s", async (role) => {
    getCurrentUser.mockResolvedValue({ id: "u1", role });
    expect((await POST(upload())).status).toBe(403);
    expect((await template.GET()).status).toBe(403);
    expect(importAssets).not.toHaveBeenCalled();
  });

  it("lets an admin check a file, writing nothing by default", async () => {
    expect((await POST(upload())).status).toBe(200);
    expect(importAssets.mock.calls[0]?.[1]).toMatchObject({ commit: false, createMissing: false, actorId: "u1" });
    expect((await template.GET()).status).toBe(200);
  });

  it("answers 400 when a commit imports nothing", async () => {
    expect((await POST(upload({ commit: "true" }))).status).toBe(400);
  });

  it("refuses a request from another site", async () => {
    const response = await POST(upload({}, { origin: "http://elsewhere.test" }));
    expect(response.status).toBe(403);
    expect(importAssets).not.toHaveBeenCalled();
  });

  it("refuses a large file", async () => {
    const response = await POST(upload({}, {}, "x".repeat(101)));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "FILE_TOO_LARGE" } });
  });
});
