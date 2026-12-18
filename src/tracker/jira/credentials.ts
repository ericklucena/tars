import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { tarsConfigDir } from "../../core/config/load.ts";

export const CREDENTIALS_FILE = "jira-credentials.json";

export interface Credentials {
  email: string;
  token: string;
  /** The site's cloud id, a UUID. Not a secret, but it lives with the token it goes with. */
  cloudId: string;
}

const UUID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export type CredentialsResult =
  | { ok: true; credentials: Credentials }
  | { ok: false; state: "no-credentials" | "credentials-unsafe" | "credentials-invalid" };

/** `$XDG_CONFIG_HOME/tars/jira-credentials.json`, with the fallback of the personal config. */
export function credentialsPath(env: NodeJS.ProcessEnv, home: string): string {
  return join(tarsConfigDir(env, home), CREDENTIALS_FILE);
}

const nonEmpty = (v: unknown): v is string => typeof v === "string" && v !== "";

/**
 * Reads the credentials file. Refuses one that group or others can read or write (not checked on
 * Windows). A failure names only the state: nothing from the file is returned.
 */
export async function readCredentials(
  path: string,
  platform: NodeJS.Platform = process.platform,
): Promise<CredentialsResult> {
  const info = await stat(path).catch((e: NodeJS.ErrnoException) => e);
  if (info instanceof Error) {
    return { ok: false, state: info.code === "ENOENT" ? "no-credentials" : "credentials-invalid" };
  }
  if (!info.isFile()) return { ok: false, state: "credentials-invalid" };
  if (platform !== "win32" && (info.mode & 0o077) !== 0) {
    return { ok: false, state: "credentials-unsafe" };
  }
  let doc: unknown;
  try {
    doc = JSON.parse(await readFile(path, "utf8"));
  } catch {
    return { ok: false, state: "credentials-invalid" };
  }
  if (typeof doc !== "object" || doc === null || Array.isArray(doc)) {
    return { ok: false, state: "credentials-invalid" };
  }
  const { email, token, cloudId, ...rest } = doc as Record<string, unknown>;
  if (
    Object.keys(rest).length > 0 ||
    !nonEmpty(email) ||
    !nonEmpty(token) ||
    !nonEmpty(cloudId) ||
    !UUID.test(cloudId)
  ) {
    return { ok: false, state: "credentials-invalid" };
  }
  return { ok: true, credentials: { email, token, cloudId } };
}
