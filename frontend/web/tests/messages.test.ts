import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Every UI string exists in vi, en and ko (AGENTS.md). */
const LOCALES = ["vi", "en", "ko"] as const;
type Tree = { [key: string]: string | Tree };

function load(locale: string): Tree {
  return JSON.parse(readFileSync(join(__dirname, "..", "messages", `${locale}.json`), "utf8"));
}

function leaves(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(path, value);
    else for (const [k, v] of leaves(value, path)) out.set(k, v);
  }
  return out;
}

/** ICU arguments used in a message, e.g. {n} and {date}; plural bodies are skipped. */
function args(message: string): string[] {
  const names = new Set<string>();
  for (const m of message.matchAll(/\{\s*([a-zA-Z_][\w]*)\s*(?:[,}])/g)) names.add(m[1]);
  return [...names].sort();
}

const trees = Object.fromEntries(LOCALES.map((l) => [l, leaves(load(l))])) as Record<string, Map<string, string>>;

describe("messages", () => {
  it.each(LOCALES)("%s has exactly the keys of en", (locale) => {
    const en = [...trees.en.keys()].sort();
    expect([...trees[locale].keys()].sort()).toEqual(en);
  });

  it.each(LOCALES)("%s has no empty message", (locale) => {
    const empty = [...trees[locale]].filter(([, v]) => !v.trim()).map(([k]) => k);
    expect(empty).toEqual([]);
  });

  it("en names the company actor 'corp', never 'developer'", () => {
    const named = [...trees.en].filter(([, v]) => /\bdevelopers?\b/i.test(v)).map(([k]) => k);
    expect(named).toEqual([]);
  });

  it.each(["vi", "ko"])("%s uses the same arguments as en", (locale) => {
    const diff = [...trees.en]
      .filter(([k, v]) => args(v).join() !== args(trees[locale].get(k) ?? "").join())
      .map(([k]) => k);
    expect(diff).toEqual([]);
  });
});
