import { describe, expect, it } from "vitest";
import { can, type Permission } from "./permissions";

describe("can", () => {
  it.each<Permission>(["users:manage", "setup:manage", "assets:import"])(
    "allows only an admin to %s",
    (permission) => {
      expect(can("ADMIN", permission)).toBe(true);
      expect(can("ENGINEER", permission)).toBe(false);
      expect(can("HOD", permission)).toBe(false);
    },
  );

  it("lets every signed-in role see the dashboard", () => {
    for (const role of ["ADMIN", "ENGINEER", "HOD"] as const) {
      expect(can(role, "dashboard:view")).toBe(true);
    }
  });
});
