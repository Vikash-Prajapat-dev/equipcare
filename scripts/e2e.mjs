/**
 * Runs the end-to-end tests on a fresh, throwaway copy of the app: build, start,
 * seed, test, remove. It never touches the database `docker compose up` uses.
 * Set E2E_KEEP=1 to leave the copy running at http://127.0.0.1:3917 afterwards.
 */
import { spawnSync } from "node:child_process";

const compose = ["compose", "-f", "e2e/compose.yml"];

function run(command, args) {
  return spawnSync(command, args, { stdio: "inherit" }).status ?? 1;
}

function down() {
  run("docker", [...compose, "down", "--volumes", "--remove-orphans"]);
}

function main() {
  down();
  let status = run("docker", [...compose, "up", "--detach", "--build", "--wait"]);
  if (status === 0) status = run("docker", [...compose, "exec", "-T", "app", "npx", "prisma", "db", "seed"]);
  if (status === 0) {
    status = run(process.execPath, ["node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(2)]);
  }
  if (status !== 0) run("docker", [...compose, "logs", "--tail", "60", "app"]);
  return status;
}

let status = 1;
try {
  status = main();
} finally {
  if (!process.env.E2E_KEEP) down();
}
process.exit(status);
