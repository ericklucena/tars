// Builders for the test-gap evaluation tests: a case and a saved report that passes every check.
import { renderTestGapsChat } from "../../core/test-gaps/render/chat.ts";
import type { TestGaps } from "../../core/test-gaps/types.ts";
import vector from "../../core/test-gaps/vectors/full.json" with { type: "json" };
import type { GapCase } from "./gap-case.ts";

/** A case that the `full` vector passes: G1 is E1, G2 and G3 are other gaps. */
export function gapCase(over: Partial<GapCase> = {}): GapCase {
  return {
    repo: "r",
    name: "c",
    description: "A case.",
    deleted: [],
    expected: [
      {
        id: "E1",
        file: "src/main/java/app/Discount.java",
        startLine: 45,
        endLine: 55,
        evidence: "x",
        risks: ["high"],
        testFiles: ["src/test/java/app/DiscountTest.java"],
        summary: "Expired coupons.",
      },
    ],
    notGaps: [
      {
        id: "N1",
        file: "src/main/java/app/Tested.java",
        startLine: 5,
        endLine: 9,
        evidence: "x",
        summary: "Tested.",
      },
      { id: "N2", file: "src/test/java/app/DiscountTest.java", summary: "A test file." },
    ],
    ...over,
  };
}

/** The saved report for `gapCase()` (a copy of the `full` vector, `edit` changes it) and its chat block. */
export function passingGaps(edit: (report: TestGaps) => void = () => {}): {
  json: TestGaps;
  md: string;
  block: string;
} {
  const json = structuredClone(vector) as unknown as TestGaps;
  for (const g of json.gaps) if (g.risk !== "high") for (const t of g.tests) delete t.code;
  edit(json);
  return { json, md: "# Test gaps\n", block: renderTestGapsChat(json, ".tars/test-gaps/a.md") };
}
