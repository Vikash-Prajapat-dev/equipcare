import type { Role } from "@prisma/client";

/** Who may do what (SPEC.md sections 2 and 7). Checked on the server. */
const permissions = {
  "dashboard:view": ["ADMIN", "ENGINEER", "HOD"],
  "account:manage": ["ADMIN", "ENGINEER", "HOD"],
  "users:manage": ["ADMIN"],
  "setup:manage": ["ADMIN"],
  "assets:import": ["ADMIN"],
  "assets:view": ["ADMIN", "ENGINEER", "HOD"],
  "assets:edit": ["ADMIN", "ENGINEER"],
  "assets:decommission": ["ADMIN"],
  "labels:print": ["ADMIN", "ENGINEER"],
  "tickets:view": ["ADMIN", "ENGINEER", "HOD"],
  "tickets:work": ["ADMIN", "ENGINEER"],
  "maintenance:view": ["ADMIN", "ENGINEER", "HOD"],
  "maintenance:work": ["ADMIN", "ENGINEER"],
  "reports:view": ["ADMIN", "ENGINEER", "HOD"],
  "audit:view": ["ADMIN"],
  "export:data": ["ADMIN"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof permissions;

export function can(role: Role, permission: Permission): boolean {
  return (permissions[permission] as readonly Role[]).includes(role);
}
