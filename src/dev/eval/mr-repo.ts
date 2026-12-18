import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { slugify, timestamp } from "../../core/output/slug.ts";
import { ensureTars } from "../../core/output/store.ts";
import type { MrCase } from "./mr-case.ts";
import { copyBase, git } from "./repo.ts";
import { placeTicket } from "./ticket-fixture.ts";

/**
 * Builds a git repository for an MR case in a new temporary folder (or `dest`, which must be
 * empty): the base `<reposDir>/<repo>` with the case's `config.yml` on `main`, then the branch
 * with one commit per entry of `commits`. With a `review.json`, it is saved under
 * `.tars/reviews/` with the refs of this branch. Same inputs give the same hashes. The caller
 * removes the folder.
 */
export async function buildMrCaseRepo(
  c: MrCase,
  opts: { reposDir: string; casesDir: string; dest?: string },
): Promise<{ dir: string; branch: string; heads: string[]; ticketFile: string | null }> {
  const dir = await realpath(opts.dest ?? (await mkdtemp(join(tmpdir(), "tars-mreval-"))));
  const home = await mkdtemp(join(tmpdir(), "tars-mrevalhome-"));
  try {
    await writeFile(join(home, "gitconfig"), "");
    const g = (...args: string[]) => git(dir, home, ...args);
    await copyBase(join(opts.reposDir, c.repo), dir);
    if (c.config !== null) {
      await mkdir(join(dir, ".tars"), { recursive: true });
      await writeFile(join(dir, ".tars", "config.yml"), c.config);
    }
    await g("init", "-q", "-b", "main");
    await g("add", "-A");
    await g("commit", "-q", "-m", `Base of ${c.repo}`);
    const baseSha = await g("rev-parse", "HEAD");
    await g("switch", "-q", "-c", c.branch);
    const heads: string[] = [];
    for (const [i, commit] of c.commits.entries()) {
      const files = join(opts.casesDir, c.repo, c.name, "commits", String(i + 1));
      if (existsSync(files)) await cp(files, dir, { recursive: true });
      for (const path of commit.deleted) await rm(join(dir, path), { force: true });
      await g("add", "-A");
      await g("commit", "-q", "--allow-empty", "-m", commit.message);
      heads.push(await g("rev-parse", "HEAD"));
    }
    await ensureTars(dir);
    if (c.review !== null) {
      const review = structuredClone(c.review) as {
        createdAt: string;
        target: { branch: string | null; refs: Record<string, string> };
      };
      review.target.refs = {
        ...review.target.refs,
        base: "main",
        head: c.branch,
        baseSha,
        startSha: baseSha,
        headSha: heads.at(-1) as string,
      };
      review.target.branch = c.branch;
      const reviews = join(dir, ".tars", "reviews");
      await mkdir(reviews, { recursive: true });
      const name = `${timestamp(new Date(review.createdAt))}-${slugify(c.branch)}.json`;
      await writeFile(join(reviews, name), `${JSON.stringify(review, null, 2)}\n`);
    }
    const ticketFile = c.ticket ? await placeTicket(dir, c.ticket) : null;
    return { dir, branch: c.branch, heads, ticketFile };
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}
