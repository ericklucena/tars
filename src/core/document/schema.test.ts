import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Ajv2020 } from "ajv/dist/2020.js";
import { DOCUMENT_FILE_SCHEMA_VERSION } from "./draft.ts";
import { DOCUMENT_KINDS, DOCUMENT_SCHEMA_VERSION } from "./types.ts";
import { validateDocument, validateDocumentDraft, validateDocumentFile } from "./validate.ts";

// biome-ignore lint/suspicious/noExplicitAny: documents are edited by path
type Json = Record<string, any>;

const read = (path: string): Json => JSON.parse(readFileSync(path, "utf8"));
const VECTORS = [
  "explanation",
  "explanation-empty",
  "explanation-long",
  "onboarding",
  "onboarding-empty",
  "onboarding-long",
];
const file = (name: string): Json => read(`src/core/document/vectors/${name}.json`);
const doc = (name = "explanation"): Json => file(name).document;
const messages = (value: unknown) => validateDocument(value).map((p) => `${p.path}: ${p.message}`);
const clone = (v: Json): Json => JSON.parse(JSON.stringify(v));

for (const name of VECTORS) {
  test(`vector ${name} is a valid file and its document a valid draft`, () => {
    assert.deepEqual(validateDocumentFile(file(name)), []);
    assert.deepEqual(validateDocumentDraft({ subject: "s", document: doc(name) }), []);
  });
}

test("the three schemas compile under strict Ajv", () => {
  for (const name of ["document", "document-draft", "document-file"]) {
    const ajv = new Ajv2020({ strict: true });
    ajv.addKeyword({ keyword: "x-schemaVersion", schemaType: "string" });
    ajv.compile(read(`schemas/${name}.v1.json`));
  }
});

test("the versions and kinds in the schemas and the code agree", () => {
  const schema = read("schemas/document.v1.json");
  assert.equal(schema["x-schemaVersion"], DOCUMENT_SCHEMA_VERSION);
  assert.equal(read("schemas/document-draft.v1.json")["x-schemaVersion"], DOCUMENT_SCHEMA_VERSION);
  assert.equal(
    read("schemas/document-file.v1.json")["x-schemaVersion"],
    DOCUMENT_FILE_SCHEMA_VERSION,
  );
  assert.deepEqual(
    schema.oneOf.map((r: Json) => r.$ref.split("/").pop()),
    [...DOCUMENT_KINDS],
  );
  for (const k of DOCUMENT_KINDS) assert.equal(schema.$defs[k].properties.kind.const, k);
});

test("tool, createdAt, warnings and relPath are the diagram file's", () => {
  const d = read("schemas/diagram-file.v1.json");
  const f = read("schemas/document-file.v1.json");
  const blank = (v: Json): Json =>
    JSON.parse(JSON.stringify(v, (k, x) => (k === "description" ? "" : x)));
  for (const key of ["tool", "createdAt", "warnings"]) {
    assert.deepEqual(blank(f.properties[key]), blank(d.properties[key]), key);
  }
  assert.deepEqual(f.$defs.relPath, d.$defs.relPath);
  assert.deepEqual(read("schemas/document.v1.json").$defs.relPath, d.$defs.relPath);
});

function refuses(name: string, edit: (d: Json) => void, includes: string): void {
  test(`refused: ${name}`, () => {
    const d = clone(doc());
    edit(d);
    const found = messages(d);
    assert.ok(
      found.some((m) => m.includes(includes)),
      `${includes} not in ${JSON.stringify(found)}`,
    );
  });
}

refuses(
  "an unknown key",
  (d) => {
    d.extra = 1;
  },
  "extra",
);
refuses(
  "an unknown key in an item",
  (d) => {
    d.gotchas[0].extra = 1;
  },
  "extra",
);
refuses(
  "an unknown key in the flow",
  (d) => {
    d.flow.extra = 1;
  },
  "extra",
);
refuses(
  "an unknown key in a source",
  (d) => {
    d.entryPoints[0].source.extra = 1;
  },
  "extra",
);
refuses(
  "another kind",
  (d) => {
    d.kind = "guide";
  },
  "oneOf",
);
refuses(
  "no entry points",
  (d) => {
    d.entryPoints = [];
  },
  "entryPoints",
);
refuses(
  "11 entry points",
  (d) => {
    d.entryPoints = Array(11).fill(d.entryPoints[0]);
  },
  "entryPoints",
);
refuses(
  "21 dependencies",
  (d) => {
    d.dependencies = Array(21).fill(d.dependencies[0]);
  },
  "dependencies",
);
refuses(
  "11 gotchas",
  (d) => {
    d.gotchas = Array(11).fill(d.gotchas[0]);
  },
  "gotchas",
);
refuses(
  "an entry point without a source",
  (d) => {
    delete d.entryPoints[0].source;
  },
  "source",
);
refuses(
  "a gotcha without a source",
  (d) => {
    delete d.gotchas[0].source;
  },
  "source",
);
refuses(
  "a title with a line break",
  (d) => {
    d.title = "a\nb";
  },
  "title",
);
refuses(
  "a name with a line break",
  (d) => {
    d.gotchas[0].name = "a\nb";
  },
  "name",
);
refuses(
  "an item text with a line break",
  (d) => {
    d.dependencies[0].text = "a\nb";
  },
  "text",
);
refuses(
  "an item text over 300",
  (d) => {
    d.dependencies[0].text = "x".repeat(301);
  },
  "text",
);
refuses(
  "an empty purpose",
  (d) => {
    d.purpose = "";
  },
  "purpose",
);
refuses(
  "a purpose over 1500",
  (d) => {
    d.purpose = "x".repeat(1501);
  },
  "purpose",
);
refuses(
  "startLine without endLine",
  (d) => {
    delete d.entryPoints[0].source.endLine;
  },
  "endLine",
);
refuses(
  "a file with ..",
  (d) => {
    d.entryPoints[0].source.file = "../x.ts";
  },
  "file",
);
refuses(
  "a flow without a diagram",
  (d) => {
    delete d.flow.diagram;
  },
  "diagram",
);
refuses(
  "a diagram that is not an object",
  (d) => {
    d.flow.diagram = "x";
  },
  "diagram",
);

test("a dependency may have no source and the lists may be empty", () => {
  assert.deepEqual(messages(doc("explanation-empty")), []);
  assert.equal(doc().dependencies[1].source, undefined);
});

test("the three document schemas and the code are at 1.1", () => {
  assert.equal(DOCUMENT_SCHEMA_VERSION, "1.1");
  assert.equal(DOCUMENT_FILE_SCHEMA_VERSION, "1.1");
  for (const name of ["document", "document-draft", "document-file"]) {
    assert.equal(read(`schemas/${name}.v1.json`)["x-schemaVersion"], "1.1", name);
  }
});

function refusesGuide(name: string, edit: (d: Json) => void, includes: string): void {
  test(`refused: a guide with ${name}`, () => {
    const d = clone(doc("onboarding"));
    edit(d);
    const found = messages(d);
    assert.ok(
      found.some((m) => m.includes(includes)),
      `${includes} not in ${JSON.stringify(found)}`,
    );
  });
}

refusesGuide(
  "an unknown key in howToRun",
  (d) => {
    d.howToRun.extra = 1;
  },
  "extra",
);
refusesGuide(
  "no places to start",
  (d) => {
    d.whereToStart = [];
  },
  "whereToStart",
);
refusesGuide(
  "11 test commands",
  (d) => {
    d.howToTest.commands = Array(11).fill(d.howToTest.commands[0]);
  },
  "commands",
);
refusesGuide(
  "a command with a line break",
  (d) => {
    d.howToTest.commands[0].command = "a\nb";
  },
  "command",
);
refusesGuide(
  "a command over 200 characters",
  (d) => {
    d.howToTest.commands[0].command = "x".repeat(201);
  },
  "command",
);
refusesGuide(
  "a command without a source",
  (d) => {
    delete d.howToRun.commands[0].source;
  },
  "source",
);
refusesGuide(
  "a convention without a source",
  (d) => {
    delete d.conventions[0].source;
  },
  "source",
);
refusesGuide(
  "a place to start without a source",
  (d) => {
    delete d.whereToStart[0].source;
  },
  "source",
);
refusesGuide(
  "16 conventions",
  (d) => {
    d.conventions = Array(16).fill(d.conventions[0]);
  },
  "conventions",
);
refusesGuide(
  "no architecture diagram",
  (d) => {
    delete d.architecture.diagram;
  },
  "diagram",
);
refusesGuide(
  "no howToTest",
  (d) => {
    delete d.howToTest;
  },
  "howToTest",
);
refusesGuide(
  "a whatItDoes over 1500",
  (d) => {
    d.whatItDoes = "x".repeat(1501);
  },
  "whatItDoes",
);

test("a guide's optional texts and empty lists are valid; its bad diagram is reported under architecture.diagram", () => {
  const d = clone(doc("onboarding-empty"));
  assert.deepEqual(messages(d), []);
  d.architecture.diagram.nodes[0].shape = "box";
  assert.ok(messages(d).some((m) => m.startsWith("architecture.diagram.nodes[0].shape")));
});
