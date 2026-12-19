import bcrypt from "bcryptjs";
import { z } from "zod";

/** bcrypt ignores everything after 72 bytes, so longer passwords are refused. */
export const passwordSchema = z
  .string()
  .min(8)
  .refine((value) => new TextEncoder().encode(value).length <= 72);

export const hashPassword = (password: string) => bcrypt.hash(password, 12);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);
