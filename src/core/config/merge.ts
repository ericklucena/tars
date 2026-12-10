import { DEFAULT_CONFIG, type Origin, type TarsConfig } from "./types.ts";

type Tree = { [key: string]: unknown };

const isTree = (v: unknown): v is Tree => typeof v === "object" && v !== null && !Array.isArray(v);

function walk(
  defaults: unknown,
  personal: unknown,
  project: unknown,
  path: string,
  origin: Record<string, Origin>,
): unknown {
  const tree = isTree(defaults) || isTree(personal) || isTree(project);
  if (!tree) {
    const [value, from]: [unknown, Origin] =
      project !== undefined
        ? [project, "project"]
        : personal !== undefined
          ? [personal, "personal"]
          : [defaults, "default"];
    if (value !== undefined) origin[path] = from;
    return value === undefined ? undefined : structuredClone(value);
  }
  const keys = new Set([
    ...Object.keys(isTree(defaults) ? defaults : {}),
    ...Object.keys(isTree(personal) ? personal : {}),
    ...Object.keys(isTree(project) ? project : {}),
  ]);
  const out: Tree = {};
  for (const key of keys) {
    const value = walk(
      isTree(defaults) ? defaults[key] : undefined,
      isTree(personal) ? personal[key] : undefined,
      isTree(project) ? project[key] : undefined,
      path ? `${path}.${key}` : key,
      origin,
    );
    if (value !== undefined) out[key] = value;
  }
  return out;
}

/** Mappings merge key by key; scalars and lists are replaced whole, project over personal over default. */
export function mergeConfig(
  personal: object | undefined,
  project: object | undefined,
): { config: TarsConfig; origin: Record<string, Origin> } {
  const origin: Record<string, Origin> = {};
  const config = walk(DEFAULT_CONFIG, personal, project, "", origin) as TarsConfig;
  return { config, origin };
}
