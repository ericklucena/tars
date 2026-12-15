const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

/**
 * The version after `current` for `bump`: `patch`, `minor`, `major`, or an explicit `x.y.z` that
 * must be higher than `current`. Returns an error message when the request cannot be met.
 */
export function nextVersion(
  current: string,
  bump: string,
): { version: string } | { error: string } {
  const cur = SEMVER.exec(current);
  if (cur === null) return { error: `current version is not x.y.z: ${current}` };
  const [major, minor, patch] = [cur[1], cur[2], cur[3]].map(Number) as [number, number, number];
  if (bump === "patch") return { version: `${major}.${minor}.${patch + 1}` };
  if (bump === "minor") return { version: `${major}.${minor + 1}.0` };
  if (bump === "major") return { version: `${major + 1}.0.0` };
  const given = SEMVER.exec(bump);
  if (given === null) return { error: `expected patch, minor, major or x.y.z, got: ${bump}` };
  const [a, b, c] = [given[1], given[2], given[3]].map(Number) as [number, number, number];
  const higher = a !== major ? a > major : b !== minor ? b > minor : c > patch;
  return higher ? { version: bump } : { error: `${bump} is not higher than ${current}` };
}

/** Replaces the first `"version": "<x>"` in `text`; undefined when there is none. */
export function setVersion(text: string, version: string): string | undefined {
  const pattern = /("version":\s*")[^"]*(")/;
  return pattern.test(text) ? text.replace(pattern, `$1${version}$2`) : undefined;
}
