import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import type { Diagram } from "../types.ts";
import { erType, renderMermaid } from "./mermaid.ts";
import { c4Function, mermaidText } from "./text.ts";

const VECTORS = ["sequence", "sequence-minimal", "component", "c4-context", "c4-container", "er"];

export function vector(name: string): Diagram {
  return JSON.parse(readFileSync(`src/core/diagram/vectors/${name}.json`, "utf8")) as Diagram;
}

/** Compares with the saved file; TARS_UPDATE_EXPECTED=1 rewrites it. A missing file fails. */
function expected(name: string, actual: string): void {
  const path = `src/core/diagram/render/expected/${name}`;
  if (process.env.TARS_UPDATE_EXPECTED === "1") writeFileSync(path, actual);
  assert.ok(existsSync(path), `${path} is missing; run with TARS_UPDATE_EXPECTED=1`);
  assert.equal(actual, readFileSync(path, "utf8"), path);
}

for (const name of VECTORS) {
  test(`snapshot: ${name}`, () => {
    expected(`${name}.mmd`, renderMermaid(vector(name)));
  });

  test(`${name}: LF only, one final newline, no trailing spaces, no fence`, () => {
    const text = renderMermaid(vector(name));
    assert.ok(text.endsWith("\n") && !text.endsWith("\n\n"));
    assert.ok(!text.includes("\r") && !text.includes("```"));
    for (const line of text.split("\n")) assert.equal(line, line.trimEnd());
  });

  test(`${name}: source locations are not written`, () => {
    assert.ok(!renderMermaid(vector(name)).includes("src/"));
  });
}

test("the first line is the diagram keyword", () => {
  const first = (n: string) => renderMermaid(vector(n)).split("\n")[0];
  assert.equal(first("sequence"), "sequenceDiagram");
  assert.equal(first("component"), "flowchart TB");
  assert.equal(first("c4-context"), "C4Context");
  assert.equal(first("c4-container"), "C4Container");
  assert.equal(first("er"), "erDiagram");
});

test("direction defaults to LR", () => {
  const d = { ...vector("component"), direction: undefined } as Diagram;
  assert.equal(renderMermaid(d).split("\n")[0], "flowchart LR");
});

test("mermaidText: one pass, so a code is not escaped again", () => {
  assert.equal(mermaidText("a;b"), "a#59;b");
  assert.equal(mermaidText('#"'), "#35;#quot;");
  assert.equal(mermaidText("<a> | b"), "#lt;a#gt; #124; b");
  assert.equal(mermaidText("plain"), "plain");
});

test("c4Function: every type, store and external form", () => {
  assert.equal(c4Function("person", undefined, false), "Person");
  assert.equal(c4Function("person", undefined, true), "Person_Ext");
  assert.equal(c4Function("person", "db", false), undefined);
  assert.equal(c4Function("person", "queue", true), undefined);
  for (const type of ["system", "container", "component"] as const) {
    const base = type[0]?.toUpperCase() + type.slice(1);
    assert.equal(c4Function(type, undefined, false), base);
    assert.equal(c4Function(type, "db", false), `${base}Db`);
    assert.equal(c4Function(type, "queue", false), `${base}Queue`);
    assert.equal(c4Function(type, undefined, true), `${base}_Ext`);
    assert.equal(c4Function(type, "db", true), `${base}Db_Ext`);
    assert.equal(c4Function(type, "queue", true), `${base}Queue_Ext`);
  }
});

test("ids are the renderer's: a participant or a node called end stays safe", () => {
  const seq = renderMermaid(vector("sequence")).split("\n");
  assert.ok(seq.some((l) => /^ {2}participant p4 as End of line$/.test(l)));
  assert.ok(
    seq.every(
      (l) =>
        !/\bend\b/.test(l) || /^ *end$/.test(l) || /: |as |^ *(alt|loop|par|else|and) /.test(l),
    ),
  );
  const comp = renderMermaid(vector("component"));
  assert.ok(comp.includes('n2["end"]'));
  assert.ok(!/^\s+end\[/m.test(comp));
});

test("edge labels are quoted, so brackets do not end them", () => {
  const d = vector("component");
  const edges = d.kind === "component" ? d.edges : [];
  const first = edges[0];
  assert.ok(first);
  const text = renderMermaid({
    ...d,
    edges: [{ ...first, label: "reads [directly] (x) {y}" }],
  } as Diagram);
  assert.ok(text.includes(`-->|"reads [directly] (x) {y}"| `));
});

test("erType: the type as the code writes it, in a form Mermaid parses", () => {
  const cases: [string, string][] = [
    ["DECIMAL(12, 2)", "DECIMAL(12,2)"],
    ["DECIMAL( 12 , 2 )", "DECIMAL(12,2)"],
    ["timestamp  with time zone", "timestamp_with_time_zone"],
    ["character varying(80)", "character_varying(80)"],
    ["List<String>", "List~String~"],
    ["Map<String, List<Int>>", "Map~String,List~Int~~"],
    ["string?", "string?"],
    ["string[]", "string[]"],
    ["int", "int"],
    ["x ", "x"],
  ];
  for (const [type, want] of cases) {
    const got = erType(type);
    assert.equal(got, want, type);
    assert.match(got, /^[A-Za-z][A-Za-z0-9_()[\],.~-]*\??$/, type);
  }
});
