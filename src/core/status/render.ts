import { CONFIG_KEYS, valueAt } from "../config/keys.ts";
import { displayPath } from "../config/load.ts";
import type { Context } from "../context.ts";
import type { Source } from "../guidelines/types.ts";
import { cell, code } from "../markdown.ts";
import type { Ticket } from "../ticket.ts";
import { type TicketUnavailable, ticketReason } from "../tickets/reader.ts";

const ACTIVE = /[`*_\\[\]{}<>|#]/;
const plain = (text: string): string => (ACTIVE.test(text) ? code(text) : text);

function show(value: unknown): string {
  if (value === undefined) return "unset";
  if (Array.isArray(value))
    return value.length === 0 ? "none" : value.map((v) => plain(String(v))).join(", ");
  return plain(String(value));
}

function stackLine(ctx: Context): string {
  const { source, stacks } = ctx.stacks;
  if (stacks.length === 0) return "**Stacks:** none detected";
  const items = stacks.map((s) =>
    s.markers.length > 0 ? `${s.name} (${s.markers.map(code).join(", ")})` : s.name,
  );
  return `**Stacks** (${source === "config" ? "from config" : "detected"}): ${items.join(", ")}`;
}

function projectLine(sources: Source[]): string {
  const items = sources.map((s) =>
    s.paths && s.paths.length > 0
      ? `${code(s.id)} (only ${s.paths.map(code).join(", ")})`
      : code(s.id),
  );
  return `- project (${sources.length})${items.length > 0 ? `: ${items.join(", ")}` : ""}`;
}

function stackLayerLine(sources: Source[]): string {
  const counts = new Map<string, number>();
  for (const s of sources) counts.set(s.profile ?? "?", (counts.get(s.profile ?? "?") ?? 0) + 1);
  const groups = [...counts].map(([name, n]) => `${name} (${n})`);
  return `- stack (${sources.length})${groups.length > 0 ? `: ${groups.join(", ")}` : ""}`;
}

/** The ticket of the current branch, or why it could not be read. */
export type TicketInfo = { ticket: Ticket | null } | { error: string };

function ticketLine(info: TicketInfo): string {
  if ("error" in info) return `**Ticket:** no branch to read: ${plain(info.error)}`;
  const t = info.ticket;
  if (t === null) return "**Ticket:** none found in the branch name or its commits";
  let line = `**Ticket:** ${plain(t.key)} (from ${t.from === "branch" ? "the branch" : "a commit"})`;
  if (t.url !== null) line += ` ${t.url}`;
  if (t.others.length > 0) line += `; also named: ${t.others.map(plain).join(", ")}`;
  return line;
}

/** Whether tickets can be read, from the credentials file alone. */
export type TicketsInfo = { state: "ok" } | { state: TicketUnavailable; path?: string };

function ticketsLine(info: TicketsInfo): string {
  if (info.state === "ok") {
    return "**Tickets:** can be read (Jira credentials found; the token is checked when a ticket is read)";
  }
  const path = info.path === undefined ? undefined : code(info.path);
  return `**Tickets:** not read: ${ticketReason(info.state, { path })}`;
}

/** The chat block of `/tars`: settings with their origin, stacks, guideline layers, warnings. */
export function renderStatus(
  ctx: Context,
  opts: {
    version: string;
    home: string;
    personalPath: string;
    ticket: TicketInfo;
    tickets: TicketsInfo;
  },
): string {
  const out: string[] = [`**TARS ${opts.version}** · ${code(ctx.root)}`, ""];

  out.push("| Setting | Value | From |", "|---|---|---|");
  for (const key of CONFIG_KEYS) {
    const value = valueAt(ctx.config, key.path.split("."));
    out.push(`| ${key.path} | ${cell(show(value))} | ${ctx.origin[key.path] ?? "default"} |`);
  }

  const personal = code(displayPath(opts.personalPath, opts.home, ctx.root, "personal"));
  out.push(
    "",
    `Config files: personal ${personal}${ctx.files.personal ? "" : " (none)"}, ` +
      `project ${code(".tars/config.yml")}${ctx.files.project ? "" : " (none)"}`,
    "",
    stackLine(ctx),
    "",
    ticketLine(opts.ticket),
    "",
    ticketsLine(opts.tickets),
    "",
    "**Guidelines**, highest precedence first:",
  );
  for (const { layer, sources } of ctx.layers) {
    out.push(
      layer === "project"
        ? projectLine(sources)
        : layer === "stack"
          ? stackLayerLine(sources)
          : `- baseline (${sources.length})`,
    );
  }

  if (ctx.warnings.length > 0) out.push("", "Warnings:", ...ctx.warnings);
  return `${out.join("\n")}\n`;
}
