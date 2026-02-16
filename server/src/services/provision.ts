import bcrypt from "bcrypt";
import { prisma } from "../lib/db.js";

const SALT_ROUNDS = 12;

/**
 * Ensure the admin user defined by CADIV_USERNAME / CADIV_PASSWORD env vars
 * exists in the database. Creates the user if missing, updates the password
 * hash if the env password has changed.
 */
export async function provisionUser(): Promise<void> {
  const username = process.env.CADIV_USERNAME;
  const password = process.env.CADIV_PASSWORD;

  if (!username || !password) {
    console.warn(
      "[provision] CADIV_USERNAME and CADIV_PASSWORD are not set — no user provisioned",
    );
    return;
  }

  try {
    const existing = await prisma.user.findUnique({ where: { username } });

    if (existing) {
      // Update password hash if it changed
      const matches = existing.passwordHash
        ? await bcrypt.compare(password, existing.passwordHash)
        : false;

      if (!matches) {
        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
        await prisma.user.update({
          where: { id: existing.id },
          data: { passwordHash },
        });
        console.log(`[provision] Updated password for user "${username}"`);
      } else {
        console.log(`[provision] User "${username}" already exists`);
      }
    } else {
      const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
      await prisma.user.create({
        data: { username, passwordHash },
      });
      console.log(`[provision] Created user "${username}"`);
    }
  } catch (err) {
    console.error("[provision] Failed to provision user:", err);
  }
}
