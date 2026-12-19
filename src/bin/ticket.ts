import { homedir } from "node:os";
import { parseArgs } from "node:util";
import {
  ConfigReadError,
  formatProblems,
  loadConfig,
  personalConfigPath,
} from "../core/config/load.ts";
import { projectRoot } from "../core/context.ts";
import { OutputError } from "../core/output/store.ts";
import { ticketUrl } from "../core/ticket.ts";
import { readAndSave, type TicketLine } from "../core/tickets/read.ts";
import { type MessageArgs, type TicketState, ticketMessage } from "../core/tickets/reader.ts";
import { createJiraReader } from "../tracker/jira/client.ts";
import { credentialsPath, readCredentials } from "../tracker/jira/credentials.ts";

declare const TARS_VERSION: string;

function fail(message: string, code: number): number {
  process.stderr.write(`ticket: ${message}\n`);
  return code;
}

async function main(): Promise<number> {
  let values: { key?: string; project?: string };
  try {
    values = parseArgs({
      options: { key: { type: "string" }, project: { type: "string" } },
      allowPositionals: false,
    }).values;
  } catch (e) {
    return fail((e as Error).message.split("\n")[0] as string, 2);
  }
  const cwd = process.cwd();
  const root = await projectRoot(cwd, values.project);
  if (root === null) return fail(`--project is not a directory: ${values.project}`, 2);
  const home = homedir();
  try {
    const loaded = await loadConfig({
      root,
      personalPath: personalConfigPath(process.env, home),
      home,
      cwd,
    });
    if (!loaded.ok) {
      process.stderr.write(formatProblems(loaded.problems));
      return 1;
    }
    const tracker = loaded.config.tracker;
    const key = values.key;
    if (key !== undefined && !new RegExp(`^(?:${tracker.keyPattern})$`).test(key)) {
      return fail(`not a ticket key: ${key}`, 2);
    }
    const say = (line: TicketLine): number => {
      process.stdout.write(`${JSON.stringify(line)}\n`);
      return 0;
    };
    const unavailable = (state: TicketState, args: MessageArgs = {}): number =>
      say({ state, message: ticketMessage(state, args) });
    if (key === undefined) return unavailable("no-key");
    const path = credentialsPath(process.env, home);
    const creds = await readCredentials(path);
    if (!creds.ok) return unavailable(creds.state, { path });
    const reader = createJiraReader({
      credentials: creds.credentials,
      url: (k) => ticketUrl(tracker, k),
      version: TARS_VERSION,
      acceptanceField: tracker.acceptanceField,
    });
    return say(await readAndSave({ root, key, reader }));
  } catch (e) {
    if (e instanceof ConfigReadError) return fail(e.message, 2);
    if (e instanceof OutputError) return fail(e.message, 1);
    throw e;
  }
}

process.exitCode = await main();
