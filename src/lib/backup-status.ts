/** When the nightly backup last worked, as noted by docker/backup/backup.sh. */
import { readFile } from "node:fs/promises";

/** A night's backup plus some slack. */
const STALE_MS = 26 * 3_600_000;

export async function backupStatus(now = new Date()): Promise<{ last: Date | null; stale: boolean }> {
  const text = await readFile(process.env.BACKUP_STATUS_FILE || "/backups/last-success", "utf8").catch(() => "");
  const time = Date.parse(text.trim());
  if (Number.isNaN(time)) return { last: null, stale: true };
  return { last: new Date(time), stale: now.getTime() - time > STALE_MS };
}
