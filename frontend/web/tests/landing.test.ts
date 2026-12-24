import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** P0-27: a public landing page (SynapseOne layout) built from the architecture doc. */
const PAGE = join(__dirname, "..", "src", "app", "[locale]", "about", "page.tsx");
type Tree = { [k: string]: string | Tree };
const en = (JSON.parse(readFileSync(join(__dirname, "..", "messages", "en.json"), "utf8")) as Tree).landing as Tree;
const node = (t: Tree, path: string) => path.split(".").reduce<Tree | string>((n, k) => (n as Tree)[k], t);
const keys = (path: string) => Object.keys(node(en, path) as Tree);

function strings(t: Tree | string): string[] {
  return typeof t === "string" ? [t] : Object.values(t).flatMap(strings);
}

const LOCALES = ["vi", "en", "ko"] as const;
const PUBLIC = join(__dirname, "..", "public");
const MAPVIEW = join(__dirname, "..", "src", "components", "map", "MapView.tsx");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const messages = (locale: string): any => JSON.parse(readFileSync(join(__dirname, "..", "messages", `${locale}.json`), "utf8")).landing;

describe("landing page", () => {
  it("is a public page at /about", () => {
    expect(existsSync(PAGE)).toBe(true);
  });

  it("lists six features", () => {
    expect(keys("features.items")).toHaveLength(6);
  });

  // P0-51 removed the "how EcoListen is built, before and after launch" section; it replaces the
  // P0-27 checks on that section's four steps, figures and dated source.
  it("has no build-process section any more (P0-51)", () => {
    const page = readFileSync(PAGE, "utf8");
    expect(page).not.toMatch(/id="process"/);
    expect(page).not.toMatch(/t\([`"]process\./);
    for (const locale of LOCALES) {
      expect(messages(locale).process, locale).toBeUndefined();
      expect(messages(locale).nav.process, locale).toBeUndefined();
    }
  });

  it("compares today and with EcoListen at each project stage", () => {
    expect(keys("compare.stages")).toEqual(["plan", "survey", "build", "operate"]);
    for (const k of keys("compare.stages")) expect(keys(`compare.stages.${k}`)).toEqual(["name", "before", "after"]);
  });

  it("never presents a biodiversity score as something EcoListen gives", () => {
    const sentences = strings(en).flatMap((s) => s.split(/(?<=[.!?])\s+/)).filter((s) => /biodiversity score/i.test(s));
    for (const s of sentences) expect(s).toMatch(/\b(never|not|no)\b/i);
  });

  // P0-45 also required the valley art in the banner; P0-49 removed it (it looked wrong behind the map).
  it("opens with a live mini map, not an illustration (P0-45)", () => {
    const page = readFileSync(PAGE, "utf8");
    const map = page.match(/<MapView\b[\s\S]*?\/>/)?.[0] ?? "";
    expect(map).toMatch(/region="da-nang"/);
    expect(map).toMatch(/interactive=\{false\}/);
    expect(page).not.toMatch(/EventCard/);
  });

  it("puts the mini map on the right of the hero text, inside the banner (P0-49)", () => {
    const page = readFileSync(PAGE, "utf8");
    const hero = page.slice(page.indexOf("function Hero("), page.indexOf("function MiniMap("));
    // two columns from lg up: text first, map second
    expect(hero).toMatch(/className="[^"]*\blg:grid-cols-\[[^"]*"/);
    expect(hero.indexOf("<MiniMap")).toBeGreaterThan(hero.indexOf("<h1"));
    // the banner closes after the map, so the map is inside it and not stacked below it
    const afterMap = hero.slice(hero.indexOf("<MiniMap"), hero.indexOf("</section>"));
    expect(afterMap).toMatch(/<\/div>/);
    // no valley art behind the map: the banner is a plain dark card
    expect(page).not.toContain("valley.svg");
  });

  it("does not call itself a phase-0 demo (P0-45)", () => {
    for (const locale of ["vi", "en", "ko"]) {
      const msgs = JSON.parse(readFileSync(join(__dirname, "..", "messages", `${locale}.json`), "utf8"));
      expect(msgs.landing.eyebrow).not.toMatch(/phase 0|giai đoạn 0|0단계|demo|데모/i);
    }
  });

  it("links only to pages that exist", () => {
    const page = readFileSync(PAGE, "utf8");
    const ok = new Set(["/", "/report", "/check-report", "/documents", "/signin", "/net-zero"]);
    // pages of the app go through <Link>
    // P0-74: the feature cards link to href={href}, read from the FEATURES table; check its values instead
    const features = [...page.matchAll(/\["\w+", \w+, "\w+", "([^"]+)"\]/g)].map((m) => m[1]);
    const internal = [...page.matchAll(/<Link\b[^>]*?href=["{`]+([^"`}]+)/g)].flatMap((m) => (m[1] === "href" ? features : [m[1]]));
    if (page.includes("href={href}")) expect(features).toHaveLength(6);
    expect(internal.length).toBeGreaterThan(0);
    expect(internal.filter((h) => !ok.has(h))).toEqual([]);
    // a plain <a> is an in-page anchor, or the one outside-source link (P0-53), whose targets are https
    const plain = [...page.matchAll(/<a\b[^>]*?href=["{`]+([^"`}]+)/g)].map((m) => m[1]);
    expect(plain.filter((h) => !h.startsWith("#") && h !== "to")).toEqual([]);
    for (const [, url] of page.matchAll(/\b(?:url|sound): "([^"]+)"/g)) expect(url).toMatch(/^https:\/\//);
  });

  it("shows each stage as a card with icon, today pressed in and EcoListen raised, not a table (P0-52)", () => {
    const page = readFileSync(PAGE, "utf8");
    const section = page.slice(page.indexOf('id="compare"'), page.indexOf('id="roadmap"'));
    expect(section).not.toBe("");
    expect(section).not.toMatch(/grid-cols-\[180px_1fr_1fr\]/);
    expect(section).toMatch(/<StageCard\b/);
    const stages = page.match(/const STAGES\b[^=]*=\s*\[([\s\S]*?)\];/)?.[1] ?? "";
    expect([...stages.matchAll(/\["(plan|survey|build|operate)", [A-Z]\w*\]/g)].map((m) => m[1])).toEqual(["plan", "survey", "build", "operate"]);
    const card = page.slice(page.indexOf("function StageCard("), page.indexOf("function StageCard(") + 3000);
    expect(card).toMatch(/compare\.stages\.\$\{k\}\.before[\s\S]*compare\.stages\.\$\{k\}\.after/);
    expect(card).toMatch(/\bclay-in\b/);
    expect(card).toMatch(/"clay\b/);
  });

  it("shows the rare animals the models listen for, with credited images and measured figures (P0-53)", () => {
    const page = readFileSync(PAGE, "utf8");
    expect(page).toMatch(/<Section id="species"/);
    for (const [file, sci] of [
      ["dakrong-gibbon-song.jpg", "Nomascus annamensis"],
      ["tursiops-aduncus.jpg", "Tursiops aduncus"],
    ]) {
      expect(existsSync(join(PUBLIC, "species", file)), file).toBe(true);
      expect(page).toContain(`"/species/${file}"`);
      expect(page).toContain(sci);
    }
    // each picture names its source and licence: the gibbon picture is the spectrogram of a real song
    // from the Zenodo dataset (no photo of N. annamensis exists on Commons; the sketch was dropped)
    expect(page).not.toContain("nomascus-annamensis.jpg");
    expect(page.match(/https:\/\/commons\.wikimedia\.org\/wiki\/File:/g)).toHaveLength(1);
    expect(page).toContain("Clink et al. (2024) · CC BY 4.0");
    expect(page).toContain("Aude Steiner · CC BY-SA 1.0");
    // figures as measured in docs/ECOLISTEN_SYSTEM_ARCHITECTURE.md, and the real gibbon recording
    for (const f of ["0.906", "0.865", "0.849", "0.814"]) expect(page).toContain(f);
    expect(page).toContain("https://doi.org/10.5281/zenodo.12706803");
    for (const locale of LOCALES) {
      const s = messages(locale).species;
      // P0-68 added four animals from the team's local research after the two with a measured model
      expect(Object.keys(s.items), locale).toEqual(["gibbon", "dolphin", "saola", "rabbit", "muntjac", "partridge"]);
      // each picture says what it is, the models do not run in the app, and the dolphin figures are not from Jeju
      for (const k of ["gibbon", "dolphin"]) expect(typeof s.items[k].caption, `${locale} ${k}`).toBe("string");
      expect(s.modelLine, locale).toMatch(/not running|chưa chạy|실행되지 않/i);
      expect(s.items.dolphin.note, locale).toMatch(/Adriatic|아드리아/);
    }
    expect(messages("en").species.lead).toMatch(/never give a biodiversity score/);
  });

  it("opens each animal as a 3D illustration to turn, with the real picture one tap away (P0-62)", () => {
    const page = readFileSync(PAGE, "utf8");
    const card = page.slice(page.indexOf("function SpeciesCard("), page.indexOf("function Member("));
    // 3D first (a credited ready-made model since P0-68); the credited spectrogram or photo stays behind a toggle
    expect(card).toMatch(/<Species3D\b[^>]*kind=\{s\.key\}/);
    expect(card).toMatch(/useState<"3d" \| "image">\("3d"\)/);
    expect(card).toMatch(/aria-pressed=/);
    // side by side, the two tiles share rows, so a name on two lines does not push one picture lower
    expect(card).toMatch(/<li className="[^"]*\bmd:grid-rows-subgrid\b[^"]*\bmd:row-span-5\b/);
    expect(card).toMatch(/<img\b/);
    expect(card).toMatch(/s\.credit/);
    // no embedded third-party viewer and no stock picture
    expect(page).not.toMatch(/sketchfab|dreamstime|<iframe/i);
    expect(page).not.toMatch(/from "three"/);
    for (const locale of LOCALES) {
      const s = messages(locale).species;
      expect(Object.keys(s.view), locale).toEqual(["model", "spectrogram", "photo"]);
      expect(typeof s.drag, locale).toBe("string");
      // the 3D animal is called an illustration, so nobody takes it for a scan or for model output
      expect(s.illustration, locale).toMatch(/illustration|minh họa|일러스트/i);
    }
  });

  it("introduces the team with university, major and role, and shows the organisations (P0-54)", () => {
    const page = readFileSync(PAGE, "utf8");
    expect(page).toMatch(/<Section id="team"/);
    for (const name of ["Tran Thi Thuy Duong", "Trinh Duong Giang", "Kang Seungjun", "Ko Seunghyeon"]) expect(page).toContain(`"${name}"`);
    for (const logo of ["vku.svg", "jnu.svg"]) {
      expect(existsSync(join(PUBLIC, "logos", logo)), logo).toBe(true);
      expect(page).toContain(`"/logos/${logo}"`);
    }
    expect(messages("en").team.roles).toEqual({ web: "Research, data, web & slides", ai: "Data processing & AI modeling" });
    for (const locale of LOCALES) {
      const team = messages(locale).team;
      expect(Object.keys(team.orgs), locale).toEqual(["vku", "jnu", "colab", "hackathon"]);
      expect(Object.keys(team.majors), locale).toEqual(["se", "ce", "edu"]);
    }
  });

  it("ends with a full footer: app pages, page sections, project links, team and fine print (P0-56)", () => {
    const page = readFileSync(PAGE, "utf8");
    expect(page).toMatch(/<Footer \/>/);
    const footer = page.slice(page.indexOf("function Footer("), page.indexOf("function FootCol("));
    expect(footer).not.toBe("");
    for (const href of ["/", "/report", "/check-report", "/documents", "/signin"]) expect(footer).toContain(`href="${href}"`);
    expect(footer).toMatch(/SECTIONS\.map/);
    expect(footer).toMatch(/to=\{CODE_URL\}/);
    expect(footer).toMatch(/to=\{DEMO_URL\}/);
    expect(footer).toMatch(/<LangSwitch \/>/);
    expect(page).toMatch(/const CODE_URL = "https:\/\/github\.com\/[^"]+"/);
    expect(page).toMatch(/const DEMO_URL = "https:\/\/[a-z0-9-]+\.github\.io\/ecolisten\/"/);
    for (const locale of LOCALES) {
      expect(Object.keys(messages(locale).footer), locale).toEqual(["tagline", "product", "page", "project", "code", "demo", "rights", "honest"]);
    }
    expect(messages("en").footer.honest).toMatch(/sample data/i);
    expect(messages("en").footer.honest).toMatch(/simulated/i);
  });

  it("serves every picture through asset(), so the GitHub Pages copy finds it under its base path", () => {
    const page = readFileSync(PAGE, "utf8");
    expect(page).not.toMatch(/src=["{`]+\/(species|logos|team)\//);
    expect(page).toMatch(/asset\((logo|image|photo|s\.image|o\.logo|m\.photo)/);
  });

  it("reads as chapters: a sound-bar eyebrow, a large heading with its lead beside it, alternating bands (P0-64)", () => {
    const page = readFileSync(PAGE, "utf8");
    const section = page.slice(page.indexOf("function Section("), page.indexOf("function StageCard("));
    expect(section).not.toBe("");
    // every chapter opens with a small label behind the sound bars
    expect(page).toMatch(/function Bars\(/);
    expect(section).toMatch(/<Eyebrow\b/);
    // the band spans the window, its content keeps the page column
    expect(section).toMatch(/<section id=\{id\}/);
    expect(section).toMatch(/mx-auto max-w-6xl/);
    // heading on the left, lead on the right from lg
    expect(section).toMatch(/lg:grid-cols-\[minmax\(0,\d+fr\)_minmax\(0,\d+fr\)\]/);
    // headings grow with the window; tracking stays loose enough for Vietnamese tone marks
    const h2 = page.match(/const H2 = "([^"]+)"/)?.[1] ?? "";
    const h1 = page.slice(page.indexOf("function Hero("), page.indexOf("function MiniMap(")).match(/<h1 className="([^"]+)"/)?.[1] ?? "";
    for (const cls of [h2, h1]) {
      expect(cls).toMatch(/text-\[clamp\(/);
      const max = Number(cls.match(/text-\[clamp\([^,]+,[^,]+,([\d.]+)rem\)\]/)?.[1]);
      expect(max).toBeGreaterThanOrEqual(3.25);
      const tracking = Number(cls.match(/tracking-\[(-?[\d.]+)em\]/)?.[1]);
      expect(tracking).toBeGreaterThanOrEqual(-0.04);
      expect(Number(cls.match(/leading-\[([\d.]+)\]/)?.[1])).toBeGreaterThanOrEqual(1.05);
    }
    // the chapters in page order and their tone: one dark band, and no two neighbours alike
    const tags = [...page.matchAll(/<Section\b[^>]*>/g)].map((m) => m[0]);
    const order = tags.map((tag) => tag.match(/\bid="(\w+)"/)?.[1]);
    const bands = tags.map((tag) => tag.match(/\bband="(\w+)"/)?.[1] ?? "plain");
    expect(order).toEqual(["features", "species", "compare", "roadmap", "status", "data", "team", "run"]);
    expect(bands.filter((b) => b === "dark")).toHaveLength(1);
    expect(bands[order.indexOf("compare")]).toBe("dark");
    // the dark band leaves text colour to the heading and lead, so white never reaches the white cards
    expect(page.match(/\bdark: "([^"]+)"/)?.[1] ?? "").not.toMatch(/\btext-white\b/);
    expect(page.slice(page.indexOf("function StageCard("), page.indexOf("function StageCard(") + 400)).toMatch(/<li className="[^"]*\btext-ink\b/);
    for (let i = 1; i < bands.length; i++) expect(bands[i], `${order[i - 1]} → ${order[i]}`).not.toBe(bands[i - 1]);
    // every chapter has a label in every language, and the heading says more than the label
    const bare = (s: string) => s.toLowerCase().replace(/^the\s+/, "").trim();
    for (const locale of LOCALES) {
      const m = messages(locale);
      for (const k of ["status", "run"]) expect(m[k].eyebrow, `${locale} ${k}`).toMatch(/\S/);
      for (const k of ["features", "species", "compare", "roadmap", "data", "team"]) {
        expect(bare(m[k].title), `${locale} ${k}`).not.toBe(bare(m.nav[k]));
      }
    }
  });

  // P0-66: the page said everything three times in long sentences; it now says it once, briefly.
  it("keeps the copy short: one line per card, each point said once (P0-66)", () => {
    const words = (s: string) => s.replace(/<\/?\w+>/g, " ").split(/\s+/).filter(Boolean).length;
    const text = (path: string) => node(en, path) as string;
    const all = strings(en);
    // at least 40% shorter than before (1037 English words, 6118 Vietnamese and 2972 Korean characters)
    expect(all.reduce((n, s) => n + words(s), 0)).toBeLessThanOrEqual(620);
    const chars = (locale: string) => strings(messages(locale)).join("").length;
    expect(chars("vi")).toBeLessThanOrEqual(3700);
    expect(chars("ko")).toBeLessThanOrEqual(1800);
    // no paragraph anywhere: the fine print is the longest thing on the page
    expect(Math.max(...all.map(words))).toBeLessThanOrEqual(30);
    expect(words(text("hero.lead"))).toBeLessThanOrEqual(20);
    for (const k of ["species", "roadmap", "data", "team", "run"]) expect(words(text(`${k}.lead`)), k).toBeLessThanOrEqual(15);
    for (const k of keys("features.items")) expect(words(text(`features.items.${k}.text`)), k).toBeLessThanOrEqual(14);
    for (const k of keys("compare.stages")) {
      for (const side of ["before", "after"]) expect(words(text(`compare.stages.${k}.${side}`)), `${k} ${side}`).toBeLessThanOrEqual(14);
    }
    // "a person confirms every alert" is a feature, not a refrain
    expect(all.filter((s) => /\bconfirms? (every|each|all)\b[^.]*\balerts?\b/i.test(s))).toHaveLength(1);
    // no em dash in any language
    for (const locale of LOCALES) expect(strings(messages(locale)).join("\n"), locale).not.toContain("—");
  });

  it("opens on a light hero with the live map tilted in 3D beside the title (P0-67)", () => {
    const page = readFileSync(PAGE, "utf8");
    const hero = page.slice(page.indexOf("function Hero("), page.indexOf("function MiniMap("));
    const mini = page.slice(page.indexOf("function MiniMap("), page.indexOf("type Band ="));
    // no dark box: a dark title on the light page
    expect(hero).not.toMatch(/bg-brand-dark/);
    expect(hero.match(/<h1 className="([^"]+)"/)?.[1]).toMatch(/\btext-ink\b/);
    // from lg up the map stands in perspective, tilted towards the title; it lies flat for less motion
    expect(mini).toMatch(/\[perspective:\d+px\]/);
    expect(mini).toMatch(/lg:\[transform:rotateY\(-\d+deg\)/);
    expect(mini).toMatch(/motion-reduce:/);
    // small dots instead of the 36 px pins of the full map, which crowd a small map
    expect(mini).toMatch(/pinStyle="dot"/);
    expect(readFileSync(MAPVIEW, "utf8")).toMatch(/pinStyle\?: "pin" \| "dot"/);
  });

  it("shows six animals from the team's research: two we can hear, four we guard by listening for threats (P0-68)", () => {
    const page = readFileSync(PAGE, "utf8");
    const keys = [...page.matchAll(/^ {4}key: "(\w+)",$/gm)].map((m) => m[1]);
    expect(keys).toEqual(["gibbon", "dolphin", "saola", "rabbit", "muntjac", "partridge"]);
    // status as "Danang local research" gives it; the partridge has no IUCN category of its own
    for (const [key, status] of [["gibbon", "EN"], ["dolphin", "NT"], ["saola", "CR"], ["rabbit", "EN"], ["muntjac", "CR"], ["partridge", "endemic"]]) {
      expect(page, key).toMatch(new RegExp(`key: "${key}",\\s*sci: "[^"]+",\\s*status: "${status}"`));
    }
    // only the gibbon and the dolphin carry measured model figures
    expect(page.match(/\bf1: "/g) ?? []).toHaveLength(2);
    // the other four turn in 3D too, in their own smaller tiles
    const tile = page.slice(page.indexOf("function AnimalTile("), page.indexOf("function AnimalTile(") + 3000);
    expect(tile).toMatch(/<Species3D\b/);
    for (const locale of LOCALES) {
      const s = messages(locale).species;
      expect(s.noModel, locale).toMatch(/no model|chưa có mô hình|모델이 아직/i);
      for (const k of ["CR", "EN", "NT", "endemic"]) expect(s.iucn[k], `${locale} ${k}`).toMatch(/\S/);
      expect(s.recoloured, locale).toMatch(/\S/);
    }
  });

  it("speaks like a conservation group, not a product pitch (P0-69)", () => {
    const text = (path: string) => node(en, path) as string;
    for (const k of ["features", "species", "compare", "roadmap", "status", "data", "team", "run"]) {
      expect(text(`${k}.title`), k).not.toMatch(/\b(models?|AI|laptops?|users?|platform|solution|product|scale|scaling)\b/i);
    }
    // the animals are many; the section is not about how many models we have
    expect(text("species.title")).not.toMatch(/\b(two|2)\b/i);
    // the hero talks about people and the forest first, not investors
    expect(text("hero.lead")).not.toMatch(/compan(y|ies)|investors?/i);
    expect(messages("vi").hero.lead).not.toMatch(/chủ đầu tư|doanh nghiệp/i);
  });
});
