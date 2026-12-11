const SPECIAL = /[\\^$.|+()[\]{}*?]/g;
const escapeChar = (text: string): string => text.replace(SPECIAL, "\\$&");

/** The regular expression source for one glob, without anchors. */
function convert(glob: string): string {
  let out = "";
  let i = 0;
  while (i < glob.length) {
    const c = glob[i] as string;
    if (c === "*" && glob[i + 1] === "*") {
      const atStart = i === 0 || glob[i - 1] === "/";
      const slash = glob[i + 2] === "/";
      if (atStart && (slash || i + 2 === glob.length)) {
        // A whole `**` segment: `**/` is any folders, zero included; a trailing `/**` is anything inside.
        out += slash ? "(?:.*/)?" : ".*";
        i += slash ? 3 : 2;
        continue;
      }
    }
    if (c === "*") {
      out += "[^/]*";
    } else if (c === "?") {
      out += "[^/]";
    } else if (c === "{") {
      const end = glob.indexOf("}", i);
      if (end < 0) {
        out += escapeChar(c);
      } else {
        out += `(?:${glob
          .slice(i + 1, end)
          .split(",")
          .map(convert)
          .join("|")})`;
        i = end + 1;
        continue;
      }
    } else {
      out += escapeChar(c);
    }
    i++;
  }
  return out;
}

/**
 * A glob as a regular expression over a whole project-relative path with `/` separators.
 * `**` as a whole segment is any number of folders; `*` and `?` stop at `/`; `{a,b}` is
 * alternatives (not nested); everything else, `[` included, is literal. A name that starts
 * with `.` matches like any other. An empty glob matches nothing.
 */
export function globToRegExp(glob: string): RegExp {
  if (glob === "") return /(?!)/;
  return new RegExp(`^${convert(glob)}$`, "s");
}

export function matchGlob(path: string, glob: string): boolean {
  return globToRegExp(glob).test(path);
}
