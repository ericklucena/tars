import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import schema from "../../../schemas/profile.v1.json" with { type: "json" };

export interface Marker {
  file: string;
  contains?: string[];
}

export interface Profile {
  name: string;
  description: string;
  detect: Marker[];
  skipDirs?: string[];
}

export class ProfileError extends Error {}

/** Folders under `profiles/` that are not stack profiles: they have no `profile.json`. */
export const RESERVED = ["baseline"];

const ajv = new Ajv2020({ strict: true, allErrors: true });
ajv.addKeyword({ keyword: "x-schemaVersion", schemaType: "string" });
const check = ajv.compile(schema);

/** Reads `<dir>/<name>/profile.json` for every folder in `dir`, sorted by name. */
export async function loadProfiles(dir: string): Promise<Profile[]> {
  let entries: string[];
  try {
    entries = (await readdir(dir, { withFileTypes: true }))
      .filter((e) => e.isDirectory() && !RESERVED.includes(e.name))
      .map((e) => e.name)
      .sort();
  } catch (e) {
    throw new ProfileError(`cannot read profiles folder ${dir}: ${(e as Error).message}`);
  }
  const profiles: Profile[] = [];
  for (const folder of entries) {
    const fail = (problem: string): never => {
      throw new ProfileError(`invalid profile ${folder}: ${problem}`);
    };
    let text: string;
    try {
      text = await readFile(join(dir, folder, "profile.json"), "utf8");
    } catch {
      return fail("profile.json not found");
    }
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch (e) {
      return fail(`not valid JSON: ${(e as Error).message}`);
    }
    if (!check(value)) {
      const err = check.errors?.[0];
      const where = err?.instancePath ? `${err.instancePath}: ` : "";
      const extra =
        err?.keyword === "additionalProperties" ? `: ${err.params.additionalProperty}` : "";
      return fail(`${where}${err?.message ?? "does not match the schema"}${extra}`);
    }
    const profile = value as unknown as Profile;
    if (profile.name !== folder) fail(`name "${profile.name}" differs from its folder`);
    for (const marker of profile.detect) {
      for (const source of marker.contains ?? []) {
        try {
          new RegExp(source, "m");
        } catch (e) {
          fail(`${marker.file}: not a valid regular expression: ${(e as Error).message}`);
        }
      }
    }
    profiles.push(profile);
  }
  return profiles;
}
