export type SlugStyle = "github" | "gitlab";

/** Heading text as it renders: no backticks or `*`, links reduced to their text. */
export function headingText(raw: string): string {
  return raw
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*]/g, "")
    .trim();
}

export function slugify(text: string, style: SlugStyle): string {
  const slug = text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}_ -]/gu, "")
    .replace(/ /g, "-");
  return style === "gitlab" ? slug.replace(/-+/g, "-") : slug;
}

/** Anchors for raw heading texts in document order; repeated slugs get `-1`, `-2`, … */
export function anchorsOf(headings: string[], style: SlugStyle): Set<string> {
  const seen = new Map<string, number>();
  const anchors = new Set<string>();
  for (const heading of headings) {
    const base = slugify(headingText(heading), style);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    anchors.add(count === 0 ? base : `${base}-${count}`);
  }
  return anchors;
}
