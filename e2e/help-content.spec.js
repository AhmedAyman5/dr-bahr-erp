// Node-only checks of the help text (no page): src/help/registry.js, src/help/content/*.js, src/help/terms.js.
// a. COVERAGE + SHAPE: which pages still have no entry (printed; a failure only once STRICT is true), registry ↔
//    content, the fields of every entry (help/STYLE_GUIDE.md), the glossary keys, the related links, no English.
// b. LABELS: every «…» must be a text that exists EXACTLY in the app (a .js / .jsx file of src/ outside src/help/).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { test, expect } from "@playwright/test";
import { HELP_PAGES, getHelpId, loadHelpGroup } from "../src/help/registry.js";
import { NAV_GROUPS } from "../src/components/layout/sidebarGroups.js";
import { PAGE_PATTERNS } from "../src/routes/pagePermissions.js";
import { patternMatches, toParts } from "../src/utils/pathMatch.js";

// Progress mode while the content is written (prompts 57–61): the pages without an entry are only printed.
// Prompt 62 (the last group, الإدارة) turns it true: then every page must have one.
const STRICT = false;

const SRC = fileURLToPath(new URL("../src", import.meta.url));
const HELP_DIR = join(SRC, "help");
// Pages that need no entry: the help itself (the login page is outside the table).
const NO_ENTRY_NEEDED = ["/help"];
// The only Latin words allowed in a help text.
const ALLOWED_LATIN = ["Excel", "PDF"];
// ONE word per idea (help/STYLE_GUIDE.md §3 rule 8): synonyms of a screen word are never written in the help text
// (content/*.js + terms.js). EXTEND this list whenever a new synonym is found (screen word in the comment).
const BANNED_SYNONYMS = [
  "متأكد", // → مُرحّل
  "متأكدة", // → مُرحّلة
  "اتأكد", // → اترحّل / اتعمله ترحيل
  "التأكيد النهائي", // → ترحيل
  "التخفيض", // → الخصم
  "النسبة اللي بتروح للدولة", // → الضريبة
  "سند دفع", // → سند صرف
  "سند تحصيل", // → سند قبض
  "فاتورة مشتريات", // → فاتورة شراء
  "مرتجع مشتريات", // → مرتجع شراء
  "الرصيد الختامي", // → الرصيد في نهاية الفترة
  "الرصيد السابق", // → رصيد أول المدة
  "لوحة التحكم", // → لوحة المتابعة
  "الصندوق", // → الخزنة
  // Prompt 59 (المخزون + البيانات الأساسية).
  "نقل مخزني", // → تحويل مخزني (التحويلات المخزنية)
  "جرد فعلي", // → الجرد / «الكمية الفعلية»
  "الكمية الدفترية", // → «الكمية في السيستم»
  "المستودع", // → المخزن
  "متوسط السعر", // → متوسط التكلفة
  "سعر التكلفة", // → متوسط التكلفة
  "معامل التحويل", // → عدد القطع في الوحدة (وحدات الصنف)
  "الوحدة الصغرى", // → الوحدة الأساسية
  // Prompt 60 (التقارير).
  "إجمالي الربح", // → مجمل الربح
  "الربح الإجمالي", // → مجمل الربح
  "هامش الربح", // → نسبة الربح
  "المديونية", // → الرصيد
  "تقادم الديون", // → أعمار الديون
  "نقطة إعادة الطلب", // → حد الطلب / «حد إعادة الطلب» (the product field)
  "الكمية الناقصة", // → الناقص
  "تاريخ الانتهاء", // → تاريخ الصلاحية
  "دفعة مقدمة", // → مدفوع مقدم
  "تقرير المخزون", // → تقارير المخزن
  "إكسل", // → Excel
  // Prompt 61 (الحسابات).
  "دفتر الأستاذ", // → كشف حساب
  "قائمة المركز المالي", // → الميزانية
  "الأرباح والخسائر", // → قائمة الدخل
  "القيد المعكوس", // → القيد العكسي
  "قيد تلقائي", // → قيد آلي
  "الحساب الأب", // → الحساب الرئيسي
  "حساب تحليلي", // → حساب فرعي
  "المطلوبات", // → الخصوم
  "الالتزامات", // → الخصوم
  "الذمم", // → العملاء / الموردين (الرصيد)
  "حقوق المساهمين", // → حقوق الملكية
  "الأرباح المحتجزة", // → أرباح مرحلة
  "مجمل الدخل", // → مجمل الربح
  "صافي الدخل", // → صافي الربح
];

function filesUnder(dir, extensions) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return filesUnder(path, extensions);
    return extensions.some((extension) => name.endsWith(extension)) ? [path] : [];
  });
}

// Every loaded group's entries + the glossary.
async function loadAll() {
  const groups = [...new Set(HELP_PAGES.map((page) => page.group))];
  const loaded = await Promise.all(groups.map((group) => loadHelpGroup(group)));
  return {
    entries: Object.assign({}, ...loaded.map((group) => group.entries)),
    contentIds: loaded.flatMap((group) => Object.keys(group.entries)),
    glossary: loaded[0]?.glossary ?? {},
  };
}

// Every string of an entry (title, lists, related labels), for the English check.
function entryTexts(entry) {
  return [
    entry.title,
    entry.oneLine,
    entry.summary,
    ...entry.whenToUse,
    ...entry.steps,
    ...entry.example,
    ...entry.warnings,
    ...entry.related.map((link) => link.label),
  ];
}

// The app's routes ("sales-invoices/:id" → "/sales-invoices/:id"; the index route = "/").
function appRoutePatterns() {
  const text = readFileSync(join(SRC, "routes", "AppRoutes.jsx"), "utf8");
  const paths = [...text.matchAll(/path="([^"]+)"/g)].map((match) => `/${match[1].replace(/^\//, "")}`);
  return ["/", ...paths.filter((path) => path !== "/*")];
}

test("coverage: the pages without a help entry (printed; a failure only when STRICT)", () => {
  const pages = ["/", ...PAGE_PATTERNS].filter((pattern) => !NO_ENTRY_NEEDED.includes(pattern));
  const missing = pages.filter((pattern) => getHelpId(pattern.replaceAll(":id", "x1")) === null);
  console.log(`Help coverage: ${pages.length - missing.length} / ${pages.length} page patterns have an entry.`);
  if (missing.length > 0) console.log(`Pages still WITHOUT a help entry (${missing.length}):\n  ${missing.join("\n  ")}`);
  if (STRICT) expect(missing, "every page needs a help entry").toEqual([]);
});

test("registry ↔ content: the same ids, no duplicates, real Sidebar groups, paths of real pages", async () => {
  const { contentIds } = await loadAll();
  const registryIds = HELP_PAGES.map((page) => page.id);
  expect(new Set(registryIds).size, "duplicate ids in the registry").toBe(registryIds.length);
  expect(new Set(contentIds).size, "duplicate ids in the content files").toBe(contentIds.length);
  expect([...contentIds].sort(), "every registry entry has a content entry and the reverse").toEqual([...registryIds].sort());

  const groupIds = NAV_GROUPS.map((group) => group.id);
  const routes = appRoutePatterns().map(toParts);
  for (const page of HELP_PAGES) {
    expect(groupIds, `${page.id}: unknown Sidebar group "${page.group}"`).toContain(page.group);
    expect(page.paths.length, `${page.id}: no paths`).toBeGreaterThan(0);
    for (const path of page.paths) {
      const parts = toParts(path);
      const known = routes.some((route) => route.length === parts.length && patternMatches(route, parts));
      expect(known, `${page.id}: "${path}" is not a route of AppRoutes.jsx`).toBe(true);
    }
  }
});

test("every entry has all its parts, known glossary words, working related links and no English", async () => {
  const { entries, glossary } = await loadAll();
  const routes = appRoutePatterns().map(toParts);
  const problems = [];
  const latinWords = (text) => (text.match(/[A-Za-z]+/g) ?? []).filter((word) => !ALLOWED_LATIN.includes(word));

  for (const [id, entry] of Object.entries(entries)) {
    const need = (ok, what) => ok || problems.push(`${id}: ${what}`);
    for (const field of ["title", "oneLine", "summary"]) need(typeof entry[field] === "string" && entry[field].trim(), `no ${field}`);
    need(entry.whenToUse?.length >= 2, "whenToUse needs at least 2 items");
    need(entry.steps?.length >= 4 && entry.steps.length <= 8, "steps: 4 to 8");
    need(entry.example?.length >= 1, "no example");
    need(entry.terms?.length >= 1, "no terms");
    need(entry.warnings?.length >= 1, "no warnings");
    need(entry.related?.length >= 1, "no related pages");
    for (const key of entry.terms ?? []) need(glossary[key], `unknown glossary key "${key}"`);
    for (const link of entry.related ?? []) {
      const parts = toParts(link.to);
      const known = routes.some((route) => route.length === parts.length && patternMatches(route, parts));
      need(known, `related "${link.to}" is not a route`);
    }
    for (const text of entryTexts(entry)) {
      const words = latinWords(text);
      need(words.length === 0, `English (${words.join(", ")}) in: ${text}`);
    }
  }
  for (const [key, item] of Object.entries(glossary)) {
    const words = latinWords(`${item.term} ${item.meaning}`);
    if (words.length > 0) problems.push(`glossary ${key}: English (${words.join(", ")})`);
  }
  expect(problems, problems.join("\n")).toEqual([]);
});

test("one word per idea: no banned synonym in the help text (content/*.js + terms.js)", () => {
  const found = [];
  for (const path of filesUnder(HELP_DIR, [".js"]).filter((file) => !file.endsWith("registry.js"))) {
    // Only the strings: comments may name a banned word.
    const strings = readFileSync(path, "utf8")
      .split("\n")
      .filter((line) => !line.trim().startsWith("//"))
      .join("\n");
    for (const word of BANNED_SYNONYMS) {
      if (strings.includes(word)) found.push(`${relative(SRC, path)}: "${word}"`);
    }
  }
  expect(found, `synonyms of a screen word (use the screen's word):\n${found.join("\n")}`).toEqual([]);
});

test("labels: every «…» in the help text exists exactly in the app (src/ outside src/help/)", () => {
  const appText = filesUnder(SRC, [".js", ".jsx"])
    .filter((path) => !path.startsWith(HELP_DIR))
    .map((path) => readFileSync(path, "utf8"))
    .join("\n");
  const missing = [];
  for (const path of filesUnder(HELP_DIR, [".js"])) {
    const text = readFileSync(path, "utf8");
    for (const [, label] of text.matchAll(/«([^»]+)»/g)) {
      if (!appText.includes(label)) missing.push(`${relative(SRC, path)}: «${label}»`);
    }
  }
  expect(missing, `labels not found in the app:\n${missing.join("\n")}`).toEqual([]);
});
