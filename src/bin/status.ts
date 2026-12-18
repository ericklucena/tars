import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { ConfigReadError, formatProblems, personalConfigPath } from "../core/config/load.ts";
import { loadContext, projectRoot } from "../core/context.ts";
import { ProfileError } from "../core/stacks/profiles.ts";
import { renderStatus, type TicketInfo, type TicketsInfo } from "../core/status/render.ts";
import { GitError, GitMissingError } from "../core/target/git.ts";
import { resolveTarget, TargetError } from "../core/target/resolve.ts";
import { ticketOf } from "../core/ticket.ts";
import { credentialsPath, readCredentials } from "../tracker/jira/credentials.ts";

declare const TARS_VERSION: string;

/** The ticket a description of the current branch would use; a git problem is a message. */
async function branchTicket(
  root: string,
  tracker: Parameters<typeof ticketOf>[1],
): Promise<TicketInfo> {
  try {
    const target = await resolveTarget({ root, kind: "branch" });
    return { ticket: ticketOf(target, tracker) };
  } catch (e) {
    if (e instanceof TargetError || e instanceof GitError || e instanceof GitMissingError) {
      return { error: e.message };
    }
    throw e;
  }
}

/** Whether Jira credentials are in place; the token itself is not tried. Never throws. */
async function ticketsInfo(home: string): Promise<TicketsInfo> {
  const path = credentialsPath(process.env, home);
  const r = await readCredentials(path).catch(() => null);
  if (r === null) return { state: "credentials-invalid" };
  return r.ok ? { state: "ok" } : { state: r.state, path };
}

async function main(): Promise<number> {
  let project: string | undefined;
  try {
    project = parseArgs({ options: { project: { type: "string" } }, allowPositionals: false })
      .values.project;
  } catch (e) {
    process.stderr.write(`status: ${(e as Error).message.split("\n")[0]}\n`);
    return 2;
  }
  const cwd = process.cwd();
  const root = await projectRoot(cwd, project);
  if (root === null) {
    process.stderr.write(`status: --project is not a directory: ${project}\n`);
    return 2;
  }
  const home = homedir();
  try {
    const ctx = await loadContext({
      root,
      cwd,
      home,
      env: process.env,
      profilesDir: fileURLToPath(new URL("../profiles/", import.meta.url)),
    });
    if (!ctx.ok) {
      process.stderr.write(formatProblems(ctx.problems));
      return 1;
    }
    process.stdout.write(
      renderStatus(ctx, {
        version: TARS_VERSION,
        home,
        personalPath: personalConfigPath(process.env, home),
        ticket: await branchTicket(root, ctx.config.tracker),
        tickets: await ticketsInfo(home),
      }),
    );
    return 0;
  } catch (e) {
    if (e instanceof ConfigReadError || e instanceof ProfileError) {
      process.stderr.write(`status: ${e.message}\n`);
      return 2;
    }
    throw e;
  }
}

process.exitCode = await main();
