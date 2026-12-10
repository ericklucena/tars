const MAX_SLUG = 60;

/** Lowercase ASCII words joined by `-`, at most 60 characters; `output` when nothing is left. */
export function slugify(label: string): string {
  const words = label
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG)
    .replace(/-+$/, "");
  return words === "" ? "output" : words;
}

const two = (n: number): string => String(n).padStart(2, "0");

/** Local time to the second, `2026-12-10T14-30-05`: no colons, so it is a valid file name. */
export function timestamp(now: Date): string {
  const date = `${String(now.getFullYear()).padStart(4, "0")}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  return `${date}T${two(now.getHours())}-${two(now.getMinutes())}-${two(now.getSeconds())}`;
}
