import { z } from "zod";
import type { CandidatePosition, ScheduleProbe } from "./house-schedule-diagnostics";
import { parseNzdCents } from "../nzd.ts";
import type { PageReference, PolicyDocument, PolicyField } from "./policy-reader.ts";

const money = (text: string) => {
  const negative = /^[-−]/.test(text);
  const cents = parseNzdCents(text.replace(/^[-−]\s*/, "").replace(/^\$\s*/, ""));
  return cents === null ? undefined : ((negative ? -cents : cents) / 100).toFixed(2);
};
const nonNegativeMoney = (text: string) => {
  const amount = money(text);
  return amount !== undefined && Number(amount) >= 0 ? amount : undefined;
};
const amiCurrency = (text: string) => text.replace(/^NZD?\s*\$/i, "$");
const sumInsured = (text: string) => {
  const amount = nonNegativeMoney(text);
  return amount !== undefined && Number(amount) > 0 ? amount : undefined;
};

const isoDate = z.iso.date();
const months = "January February March April May June July August September October November December".toLowerCase().split(" ");
const date = (text: string) => {
  if (isoDate.safeParse(text).success) return text;
  const numeric = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  const named = /^(\d{1,2})[- ]([a-z]{3,9})[- ](\d{4})$/i.exec(text);
  if (!numeric && !named) return undefined;
  const month = numeric ? Number(numeric[2]) : months.findIndex((name) => [name, name.slice(0, 3)].includes(named![2].toLowerCase())) + 1;
  const [, day, , year] = (numeric ?? named)!;
  const value = `${year}-${String(month).padStart(2, "0")}-${day.padStart(2, "0")}`;
  return isoDate.safeParse(value).success ? value : undefined;
};

const meridiem = String.raw`[ap]\.?m\.?`;
const clock = String.raw`(?:(?:[01]?\d|2[0-3]):[0-5]\d\s*(?:${meridiem})?|(?:0?[1-9]|1[0-2])\s*${meridiem}|midnight|midday|noon)`;
const clockPrefix = new RegExp(`^(?:at )?${clock}(?: on |\\s*,\\s*)`, "i");
const clockSuffix = new RegExp(`\\s+(?:at )?${clock}$`, "i");
const scheduleDate = (text: string) => date(text.trim().replace(/\.$/, "").replace(clockPrefix, "").replace(clockSuffix, "").replace(/\s*\/\s*/g, "/"));
function associatedDate(text: string, field: "startDate" | "amendmentDate") {
  const clause = field === "startDate" ? text.replace(/^from\s*:?\s+/i, "") : text;
  const direct = scheduleDate(clause);
  if (direct) return { value: direct, evidence: clause };
  // The sentence must begin with the label's date. Never search the rest of the prose for a date.
  for (const { index } of clause.slice(0, 80).matchAll(/\. +(?=[A-Z])/g)) {
    if (/^(?:or|alternatively)\b/i.test(clause.slice(index + 1).trimStart())) break;
    const evidence = clause.slice(0, index + 1);
    const value = scheduleDate(evidence);
    if (value) return { value, evidence };
  }
}
const choices = (...options: string[]) => (value: string) => options.find((option) => compact(option) === compact(value));
const yesNo = choices("Yes", "No");
const number = (text: string) => /^\d{1,5}(?:\.\d{1,2})?$/.test(text) && Number(text) > 0 ? String(Number(text)) : undefined;
const year = (text: string) => /^(?:1[0-9]{3}|2[0-9]{3})$/.test(text) ? text : undefined;
const storeys = (text: string) => /^\d{1,2}$/.test(text) ? number(text) : undefined;
const floor = (text: string) => number(text.replace(/\s*(?:m²|m2|square metres)$/i, ""));
const hazardTax = /\s*\(?\s*(excl(?:uding)?\.?|ex|incl(?:uding)?\.?)\s+GST\s*\)?$/i;
function hazard(text: string) {
  const qualifier = hazardTax.exec(text);
  if (qualifier) {
    const value = nonNegativeMoney(text.slice(0, qualifier.index).trim());
    return value === undefined ? undefined : `${value} ${qualifier[1].toLowerCase().startsWith("ex") ? "excluding GST" : "including GST"}`;
  }
  return yesNo(text) ?? choices("Included", "Not included", "Applies")(text) ?? nonNegativeMoney(text);
}
function benefitCondition(text: string) {
  const amount = /^(?:limit|excess)[: ]+\s*(\$\s*[\d,.]{1,15})$/i.exec(text);
  return choices("Subject to policy wording", "Subject to policy terms and conditions")(text)
    || (amount && nonNegativeMoney(amount[1]) !== undefined ? text : undefined);
}
function hazardExcludingGst(text: string) {
  const amount = nonNegativeMoney(text);
  if (amount !== undefined) return amount + " excluding GST";
  const qualified = hazard(text);
  return qualified?.endsWith(" excluding GST") ? qualified : undefined;
}

type Section = "overview" | "premium" | "home" | "cover" | "excess" | "options" | "generic";
type Rule = { label: RegExp; sections: readonly Section[]; parse: (value: string) => string | undefined; kind?: "money" | "date" };
const overview = ["overview"] as const;
const premium = ["overview", "premium"] as const;
const home = ["overview", "home", "cover"] as const;
const excess = ["overview", "home", "cover", "excess"] as const;
const options = ["options"] as const;
const rule = (label: RegExp, sections: readonly Section[], parse: Rule["parse"], kind?: Rule["kind"]): Rule => ({ label, sections, parse, kind });
const moneyRule = (label: RegExp, sections: readonly Section[], parse = nonNegativeMoney) => rule(label, sections, parse, "money");
const dateRule = (label: RegExp) => rule(label, overview, scheduleDate, "date");

export const scheduleRules = {
  product: rule(/cover level|product(?: name)?/i, home, choices("Home Plus", "Home", "Home Insurance")),
  issueDate: dateRule(/issue date|date issued|schedule issued/i),
  startDate: dateRule(/policy start(?: date)?|insurance start date|start date|(?:policy|cover) (?:starts|commences)(?: on)?/i),
  endDate: dateRule(/policy end date|insurance end date|end date|(?:policy )?expiry date|(?:policy|cover) (?:ends|expires)(?: on)?/i),
  amendmentDate: dateRule(/this document is your amended policy schedule effective from|amendment effective date|effective date of (?:this )?amendment|date of amendment|effective from/i),
  annualPremium: moneyRule(/annual premium(?: \((?:incl(?:uding)?\.?|excl(?:uding)?\.?) GST\))?|total annual premium|premium per year/i, premium),
  paymentFrequency: rule(/(?:premium )?payment frequency|payment interval|paid/i, premium,
    (text) => choices("Weekly", "Fortnightly", "Monthly", "Quarterly", "Half-yearly", "Annually", "Yearly")(text.replace(/\s+instalments?$/i, ""))),
  amendmentAmount: moneyRule(/amendment amount|additional premium(?: payable)?|premium adjustment/i, premium, money),
  adjustedPremium: moneyRule(/(?:total )?adjusted premium/i, premium, money),
  gst: moneyRule(/GST(?: amount| \(15 ?%\))?|includes GST/i, premium, money),
  propertyType: rule(/property type|type of (?:property|home|dwelling)|home type|dwelling type|what type of (?:home|property|dwelling) is (?:it|this)\??/i, home,
    choices("House", "Standalone house", "Detached house", "Townhouse", "Terrace House", "Townhouse, Terrace House or Duplex", "Unit", "Apartment", "Flat", "Duplex", "Residential dwelling")),
  occupancy: rule(/who lives in the home\??|(?:declared )?occupancy(?: type)?|occupied by|how is (?:this|your|the) (?:home|property) (?:occupied|used)\??|(?:is (?:this|your|the) (?:home|property) )?owner[- ]occupied\??/i, home,
    choices("Owner occupied", "Owner-occupied", "Owner lives in the home", "You live in the home", "Owner", "Tenanted", "Rented", "Unoccupied", "Vacant", "Holiday home", "Yes", "No")),
  buildingYear: rule(/year built|building year|when was (?:your|the) home built\??/i, home, year),
  floorArea: rule(/floor area(?: of (?:the )?home(?: and attached garage)?)?(?: \(in square metres\)| \(m[²2]\))?/i, home, floor),
  storeys: rule(/number of storeys|how many storeys does (?:the|your) home have\??/i, home, storeys),
  homeSumInsured: moneyRule(/home sum insured|building sum insured/i, home, sumInsured),
  settlement: rule(/basis of settlement|settlement basis/i, home, choices("Sum insured replacement", "Replacement")),
  naturalHazards: rule(/natural hazards? cover(?: \((?:NHCover|NHC)\))?|NHCover(?:\s*\(\s*excluding GST\s*\))?|natural hazards commission cover/i, excess, hazard),
  standardExcess: moneyRule(/standard excess|home excess|base excess/i, excess),
  hazardExcess: moneyRule(/natural hazards? (?:damage )?excess/i, excess),
  specialHazardExcess: moneyRule(/special natural hazards? (?:damage )?excess|natural hazards?(?: damage)?(?:\s*[-–—:]\s*| )special excess/i, excess),
  nonNhiExcess: moneyRule(/non(?:\s*[-‐‑‒–—]\s*| )NHI Act property natural hazards? damage excess/i, excess),
  nhiExcess: moneyRule(/NHI Act (?:property )?(?:natural hazards? (?:damage )?)?excess|NHCover excess/i, excess),
  earthquakeExcess: moneyRule(/earthquake excess/i, excess),
  floodExcess: moneyRule(/flood excess/i, excess),
  methExcess: moneyRule(/methamphetamine contamination excess/i, excess),
  additionalExcess: moneyRule(/additional excess/i, excess),
  specialExcess: moneyRule(/special excess/i, excess),
  voluntaryExcess: moneyRule(/voluntary excess/i, excess),
  unoccupiedExcess: moneyRule(/unoccupied (?:home )?excess/i, excess),
  glassExcess: moneyRule(/glass excess/i, excess),
  heritage: rule(/additional costs for heritage homes/i, options, yesNo),
  excessFreeGlass: rule(/excess[- ]free glass and bathroom fixtures/i, options, yesNo),
  lifestyleFencing: rule(/lifestyle block fencing/i, options, yesNo),
  matchingFloor: rule(/matching floor coverings/i, options, yesNo),
} as const;

export type ScheduleField = keyof typeof scheduleRules;
export const scheduleFields = Object.keys(scheduleRules) as ScheduleField[];
export const benefitFields = ["heritage", "excessFreeGlass", "lifestyleFencing", "matchingFloor"] as const satisfies readonly ScheduleField[];
export type BenefitField = typeof benefitFields[number];
export const overviewFields = ["product", "issueDate", "startDate", "endDate", "amendmentDate"] as const satisfies readonly ScheduleField[];
export const premiumFields = ["annualPremium", "paymentFrequency", "amendmentAmount", "adjustedPremium", "gst"] as const satisfies readonly ScheduleField[];
export const propertyFields = ["propertyType", "occupancy", "buildingYear", "floorArea", "storeys", "homeSumInsured", "settlement", "naturalHazards"] as const satisfies readonly ScheduleField[];
export const excessFields = ["standardExcess", "hazardExcess", "specialHazardExcess", "nonNhiExcess", "nhiExcess", "earthquakeExcess", "floodExcess", "methExcess", "additionalExcess", "specialExcess", "voluntaryExcess", "unoccupiedExcess", "glassExcess"] as const satisfies readonly ScheduleField[];
export const essentialFields = ["product", "startDate", "endDate", "homeSumInsured", "settlement", "standardExcess", "annualPremium"] as const satisfies readonly ScheduleField[];

type Cell = { text: string; x: number; right: number };
type Row = { y: number; cells: Cell[] };
type TextItem = { str: string; transform: readonly number[]; width: number };
type Explicit = Extract<PolicyField<string>, { status: "explicit" }>;
type Candidate = Pick<Explicit, "value" | "evidence">;
export type HouseSchedule = {
  amended: boolean;
  provider: { brand: string; legalInsurer: string };
  brand: PageReference;
  issuer: PageReference;
  title: PageReference;
  amendment?: PageReference;
  fields: Record<ScheduleField, PolicyField<string>>;
  conditions: Partial<Record<BenefitField, PolicyField<string>>>;
};
export type ScheduleIdentityIssue = "unsupported" | "unsupported-category" | "unsupported-document" | "ambiguous-document";
export type ScheduleRead = { schedule: HouseSchedule } | { issue: ScheduleIdentityIssue | "complexity" };
export type ScheduleStage = "layout" | "classification" | "fields" | "validation";
export type ScheduleProgress = (stage: ScheduleStage | null, operations: number) => void;
type Spend = () => void;
class ScheduleWorkLimit extends Error {}

function visualRows(items: readonly TextItem[]) {
  const positions = items.flatMap(({ str, transform, width }) => {
    const [, b, c, , x, y] = transform;
    const value = str.trim().replace(/\s+/g, " ");
    return value && [x, y, width].every(Number.isFinite) && b === 0 && c === 0
      ? [{ text: value, x, y, right: x + width }] : [];
  }).sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: Row[] = [];
  for (const { y, ...cell } of positions) {
    const row = rows.at(-1);
    if (row && Math.abs(row.y - y) <= 2) row.cells.push(cell);
    else rows.push({ y, cells: [cell] });
  }
  return rows.map(({ y, cells }) => {
    const merged: Cell[] = [];
    for (const cell of cells.sort((a, b) => a.x - b.x)) {
      const last = merged.at(-1);
      if (last && cell.x >= last.x && cell.x - last.right < 9) {
        last.text += cell.text.startsWith(".") ? cell.text : ` ${cell.text}`;
        last.right = Math.max(last.right, cell.right);
      } else merged.push(cell);
    }
    return { y, cells: merged };
  });
}

const homeBenefitsHeading = /^your home optional benefits$/i;
const homeExcessHeading = /^your home excesses$/i;
const addedToPolicyColumn = /^added to (?:(?:your|the|this) )?policy\s*\??$/i;
const headingSections: readonly [RegExp, Section][] = [
  [/^(?:your )?(?:policy|insurance|schedule) details$|^(?:period of insurance|policy period|insurance period)$/i, "overview"],
  [/^(?:your )?(?:premium|premium details|premium information|payment details|premium breakdown|amendment premium)$/i, "premium"],
  [/^(?:your )?(?:home|property|building|insured property) details$/i, "home"],
  [/^(?:your )?(?:cover|cover details|sum insured details)$/i, "cover"],
  [/^(?:your )?(?:excess|excesses|excess details|applicable excesses|special excesses|cover and excesses)$/i, "excess"],
  [homeExcessHeading, "excess"],
  [/^(?:your )?(?:optional benefits|optional cover)(?: (?:added to|on) (?:your|the|this) policy)?$/i, "options"],
  [homeBenefitsHeading, "options"],
  [/^(?:important information|policy wording|general (?:policy )?information|about (?:your|this) policy|definitions|(?:claim )?examples|contact us|exclusions|what we cover|what we pay|available optional benefits|optional benefits guide)$/i, "generic"],
];
const selectionColumn = /^(?:added to (?:(?:your|the|this) )?policy|selected|included(?: in (?:(?:your|the|this) )?(?:policy|cover))?)\??$/i;
const compact = (text: string) => text.normalize("NFKC").replace(/[\s\u00ad\u200b-\u200d\ufeff]/g, "").toLowerCase();
const supportedTitle = /^(?:ami)?(?:your)?(amended)?homeinsurance(amended)?policyschedule$/;
const homeTitle = /^(?:ami)?(?:your)?(?:amended)?homeinsurance$/;
const otherCategory = /^(?:ami)?(?:your)?(?:amended)?(?:contents|car|motorvehicle|vehicle|travel|landlord(?:['’]s)?(?:home)?|homeandcontents)insurance(?:(?:amended)?policyschedule|policywording|renewalnotice)?$/;
const otherType = /^(?:your)?(?:ami)?(?:homeinsurance|insurance)?(?:renewal(?:notice|invitation)?|(?:(?:premium|tax))?invoice|premium(?:notice|statement)|(?:full)?policywording)(?:for(?:your)?homeinsurance)?$/;
const titleWords = /^(?:(?:ami|your|amended|home|insurance|policy|schedule|contents|car|motor|vehicle|travel|landlord(?:['’]s)?|and|renewal|notice|invitation|premium|tax|invoice|statement|wording|full|for))+$/;
const brandText = /^(?:ami(?:insurance)?|(?:https:\/\/)?(?:www\.)?ami\.co\.nz(?:\/policy-documents)?\/?|thankyouforchoosingtoinsureyourpropertywithami[.!]?)$/;
const issuerText = /^(?:(?:legal)?insurer:?)?iagnewzealandlimited(?:\(iag\))?$/;
const brandInLine = /(?:^|[\s(])((?:https:\/\/)?(?:www\.)?ami\.co\.nz\/policy-documents)(?=$|[\s),;]|\.(?:\s|$))/i;
const issuerInLine = /(?:^|\s)(IAG New Zealand Limited\s*\(IAG\))(?=$|[\s,;]|\.(?:\s|$))/i;
const amendmentStatement = "This document is your amended Policy Schedule effective from";
const amendmentKey = compact(amendmentStatement);
const issuedFooter = /\b(issued at \d{1,2}:\d{2}\s*(?:AM|PM)?\s+on)\s+(\d{1,2}\/\d{1,2}\/\d{4})$/i;
const pdfLabel = (label: RegExp) => new RegExp(`^(${label.source})(?:\\s*[:–]\\s*|\\s+|$)(.*)$`, "i");
const matchers = Object.fromEntries(scheduleFields.map((key) => [key, pdfLabel(scheduleRules[key].label)])) as Record<ScheduleField, RegExp>;

// Join short runs of neighbouring text cells for identification only. Field
// extraction still uses the original visual rows and their individual columns.
function identitySpans(cells: Cell[]) {
  return cells.flatMap((cell, index) => {
    const spans = [{ ...cell, key: compact(cell.text) }];
    let span = spans[0];
    for (const next of cells.slice(index + 1, index + 5)) {
      if (next.x - span.right > 76 || span.text.length + next.text.length > 145) break;
      const text = `${span.text} ${next.text}`;
      span = { text, key: compact(text), x: cell.x, right: Math.max(span.right, next.right) };
      spans.push(span);
    }
    return spans;
  });
}

type HeaderSpan = { text: string; key: string; from: number; to: number; x: number; right: number };
function header(rows: Row[], spend: Spend) {
  const head = rows.slice(0, 16).filter(({ y }) => rows[0].y - y <= 235);
  const lines = head.map(({ cells }) => identitySpans(cells).filter(({ key }) => key.length <= 85 && titleWords.test(key)));
  const entries: HeaderSpan[] = [];
  type TitleCell = typeof lines[number][number];
  const alignments = new Map<TitleCell, TitleCell[][]>();
  function extend(span: HeaderSpan, last: TitleCell, depth: number) {
    spend();
    if (supportedTitle.test(span.key) || homeTitle.test(span.key) || otherCategory.test(span.key) || otherType.test(span.key)) entries.push(span);
    if (depth === 3) return;
    let matches = alignments.get(last);
    if (!matches) {
      matches = [];
      alignments.set(last, matches);
    }
    for (let next = span.to + 1; next <= span.to + 2 && next < head.length; next++) {
      if (head[span.to].y - head[next].y > 44 || head[span.from].y - head[next].y > 105) break;
      const aligned = matches[next] ??= lines[next].filter((cell) => {
        spend();
        return cell.x <= last.right + 12 && last.x <= cell.right + 12;
      });
      for (const cell of aligned) {
        spend();
        if (span.key.length + cell.key.length > 85) continue;
        extend({
          text: `${span.text} ${cell.text}`, key: span.key + cell.key, from: span.from, to: next,
          x: Math.min(span.x, cell.x), right: Math.max(span.right, cell.right),
        }, cell, depth + 1);
      }
      if (aligned.length) break;
    }
  }
  lines.forEach((line, index) => line.forEach((cell) => extend({ ...cell, from: index, to: index }, cell, 0)));
  return entries;
}

type IdentityToken = { text: string; page: number };
type Identification = {
  title: { text: string; amended: boolean };
  brand: IdentityToken;
  issuer: IdentityToken;
  amendment?: IdentityToken;
} | { issue: ScheduleIdentityIssue };

function classify(pages: Row[][], spend: Spend): Identification {
  const headers = pages.map((rows) => header(rows, spend));
  const titles = (headers[0] ?? []).flatMap((entry) => {
    const match = supportedTitle.exec(entry.key);
    return match ? [{ ...entry, amended: Boolean(match[1] || match[2]) }] : [];
  });
  const title = titles.find(({ amended, key }) => amended && !key.startsWith("ami"))
    ?? titles.find(({ amended }) => amended) ?? titles.find(({ key }) => !key.startsWith("ami")) ?? titles[0];
  const categories = headers.flatMap((entries, page) => entries.filter(({ key }) => otherCategory.test(key)).map((entry) => ({ ...entry, page })));
  const otherDocuments = headers.flat().filter(({ key }) => otherType.test(key));
  const fieldMarkers = ["product", "homeSumInsured", "settlement", "standardExcess"] as const;
  const located = new Set<typeof fieldMarkers[number]>();
  let brand: IdentityToken | undefined, linkedBrand: IdentityToken | undefined, greeting: IdentityToken | undefined;
  let issuer: IdentityToken | undefined, inlineIssuer: IdentityToken | undefined, amendment: IdentityToken | undefined;
  let homeHeading = false;
  for (const [index, rows] of pages.entries()) {
    const page = index + 1;
    for (const { cells } of rows) {
      for (const { key, text } of identitySpans(cells)) {
        spend();
        if (brandText.test(key)) {
          if (key.startsWith("thankyou")) greeting ??= { text, page };
          else brand ??= { text, page };
        }
        if (issuerText.test(key)) issuer ??= { text, page };
        if ((!brand && !linkedBrand) || (!issuer && !inlineIssuer)) {
          const normalized = text.normalize("NFKC");
          const link = !brand && !linkedBrand && brandInLine.exec(normalized);
          if (link) linkedBrand = { text: link[1], page };
          const legalName = !issuer && !inlineIssuer && issuerInLine.exec(normalized);
          if (legalName) inlineIssuer = { text: legalName[1], page };
        }
        if (page === 1 && key.startsWith(amendmentKey)) amendment ??= { text, page };
        homeHeading ||= /^(?:your)?(?:home|property|building)details$/.test(key);
        for (const field of fieldMarkers) {
          if (!located.has(field) && matchers[field].test(text)) located.add(field);
        }
      }
    }
  }
  brand ??= linkedBrand ?? greeting;
  issuer ??= inlineIssuer;
  if (!brand || !issuer) return { issue: "unsupported" } as const;
  const home = (headers[0] ?? []).some(({ key }) => homeTitle.test(key) || key.includes("homeinsurance") && otherType.test(key));
  const corroborated = located.size >= 2 && (homeHeading || located.has("homeSumInsured"));
  if (!title) {
    if (categories.length && home) return { issue: "ambiguous-document" } as const;
    if (categories.length) return { issue: "unsupported-category" } as const;
    return { issue: home || otherDocuments.length && corroborated ? "unsupported-document" : "unsupported" } as const;
  }
  // A wrapped amended title also contains the shorter, unprefixed standard title.
  const independentStandard = title.amended && titles.some((entry) => !entry.amended &&
    !(entry.from >= title.from && entry.to <= title.to && entry.x >= title.x - 12 && entry.right <= title.right + 12));
  const amended = title.amended || Boolean(amendment);
  const laterAmended = !amended && headers.slice(1).some((lines) => lines.some(({ key }) => {
    const match = supportedTitle.exec(key);
    return Boolean(match?.[1] || match?.[2]);
  }));
  const competingCategory = categories.some(({ key, from, page }) =>
    /(?:policyschedule|policywording|renewalnotice)$/.test(key) || page === 0 && from <= title.to);
  // A schedule can refer to policy wording without containing a second document.
  const competingType = otherDocuments.some(({ key }) => !/^(?:policywording|renewal)$/.test(key));
  if (competingCategory || competingType || independentStandard || laterAmended) return { issue: "ambiguous-document" } as const;
  if (!corroborated) return { issue: "unsupported" } as const;
  return { title: { ...title, amended }, brand, issuer, amendment: title.amended ? undefined : amendment } as const;
}

function firstCellAt(cells: readonly Cell[], x: number) {
  let low = 0, high = cells.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (cells[middle].x < x) low = middle + 1;
    else high = middle;
  }
  return low;
}

function following(rows: Row[], index: number, cell: Cell) {
  const next = rows[index + 1];
  if (!next || rows[index].y - next.y > 25) return;
  const candidate = next.cells[firstCellAt(next.cells, cell.x - 16)];
  return candidate && candidate.x <= cell.x + 16 ? candidate : undefined;
}

function valuesBeside(rows: Row[], index: number, column: number, rest: string) {
  if (rest) return [rest];
  const { cells } = rows[index];
  const beside = cells[column + 1];
  if (beside) {
    if (/^(?:NZ)?\$$/i.test(beside.text) && cells[column + 2]) return [`${beside.text} ${cells[column + 2].text}`];
    return [beside.text, ...(cells[column + 2] ? [cells[column + 2].text] : [])];
  }
  const below = following(rows, index, cells[column]);
  return below ? [below.text] : [];
}

const positionedFields = [
  "startDate", "endDate", "amendmentDate", "propertyType", "occupancy", "naturalHazards",
  "hazardExcess", "specialHazardExcess", "nonNhiExcess", "nhiExcess", "methExcess", ...benefitFields,
] as const satisfies readonly ScheduleField[];
const positionedFieldSet = new Set<ScheduleField>(positionedFields);
const fragmentLabel = (label: RegExp) => pdfLabel(new RegExp(label.source.replace(/[a-z]{2,}/gi,
  (word) => [...word].join("\\s*")), "i"));
const positionedMatchers = Object.fromEntries(positionedFields.map((field) =>
  [field, fragmentLabel(scheduleRules[field].label)])) as Record<typeof positionedFields[number], RegExp>;
const positionedPeriod = fragmentLabel(/period of insurance|policy period|insurance period/i);
const periodColumns = { startDate: fragmentLabel(/from/i), endDate: fragmentLabel(/to/i) };
const amountHeader = /^(?:amount|(?:cover|excess) amount|your excess|excess|limit(?: of cover)?|sum insured(?:\s*\/\s*limit)?)(?:\s*\(NZD\))?$/i;
const amountTableHeader = /^(?:cover(?: and excess)?|coverage|excess(?: category| type| amount)?|item|amount|limit|value)$/i;
const descriptionHeader = /^(?:description|explanation|notes|details)$/i;
const exampleHeader = /^(?:example(?: amount)?|illustration)$/i;
const questionHeader = /^(?:question|(?:property|home) details?|item)$/i;
const answerHeader = /^(?:answer|your answer|response)$/i;
const labelledSelection = /^yes\s*(?:\/|or)\s*no\??$/i;
const benefitHeader = /^(?:benefit|optional benefits|optional cover)$/i;

// These spans are confined to a visual row. A label can continue on the next
// aligned baseline, while a value in a selected table column remains on its row.
function nearby(cells: readonly Cell[], column: number, gap: number) {
  const spans: { text: string; end: number }[] = [];
  for (let end = column; end < cells.length && end < column + 5; end++) {
    if (end > column && cells[end].x - cells[end - 1].right > gap) break;
    spans.push({ text: end === column ? cells[end].text : `${spans.at(-1)!.text} ${cells[end].text}`, end });
  }
  return spans;
}

type LabelLine = { row: number; start: number; end: number };
type PositionedLabel = LabelLine & { text: string; prior: LabelLine[]; prefixLength: number; valueRow?: number; interrupted: boolean };
type SelectionLane = { left: number; right: number };
type Locate = (text: string, row: number, x: number, excluded?: true) => void;
const namedExcessLabels = ["nonnhiactpropertynaturalhazarddamageexcess", "nonnhiactpropertynaturalhazardsdamageexcess",
  "methamphetaminecontaminationexcess"];

const inValueColumn = (x: number, lane: SelectionLane) => x >= lane.left && x <= lane.right;
const namedExcessKey = (text: string) => compact(text).replace(/[-‐‑‒–—]/g, "");

const amountAnchors = ["standardExcess", "voluntaryExcess", "nonNhiExcess", "methExcess"] as const;

function alignedAmountColumn(rows: Row[], index: number, origin: number, wrappedExcessRows: ReadonlySet<number>, spend: Spend): SelectionLane | undefined {
  const anchors: { field: typeof amountAnchors[number]; value: Cell; note: Cell }[] = [];
  for (const direction of [-1, 1]) {
    for (let offset = 1; offset <= 10; offset++) {
      spend();
      const rowIndex = index + offset * direction;
      const row = rows[rowIndex];
      if (!row || Math.abs(row.y - rows[index].y) > 160) break;
      const [label, value, note] = row.cells;
      if (row.cells.slice(1).some(({ text }) => amountHeader.test(text) || descriptionHeader.test(text) || exampleHeader.test(text)) ||
        !wrappedExcessRows.has(rowIndex) && headingSections.some(([pattern]) => pattern.test(label.text))) break;
      if (row.cells.length !== 3 || Math.abs(label.x - origin) > 18 || value.x < label.right + 9 ||
        note.x < value.right + 18 || !/^(?:\$|NZD?\s*\$|NZD\b)/i.test(value.text) ||
        nonNegativeMoney(amiCurrency(value.text)) === undefined || !/^[a-z]+(?:[ -][a-z]+)+\.?$/i.test(note.text)) continue;
      const field = amountAnchors.find((field) => matchers[field].exec(label.text)?.[2] === "");
      if (field) anchors.push({ field, value, note });
    }
  }
  const standard = anchors.find(({ field }) => field === "standardExcess");
  if (!standard || !anchors.some(({ field }) => field !== "standardExcess")) return;
  if (anchors.some(({ value, note }) => Math.abs(note.x - standard.note.x) > 18 ||
    Math.min(Math.abs(value.x - standard.value.x), Math.abs(value.right - standard.value.right)) > 12)) return;
  return {
    left: Math.min(...anchors.map(({ value }) => value.x)) - 16,
    right: Math.min(...anchors.map(({ note }) => note.x - 12), Math.max(...anchors.map(({ value }) => value.right)) + 12),
  };
}

function positionedLabels(rows: Row[], row: number, column: number, spend: Spend, namedExcesses = false, amountLane?: SelectionLane) {
  const origin = rows[row].cells[column].x;
  const labels: PositionedLabel[] = [];
  function collect(line: LabelLine, text: string, prior: LabelLine[], prefixLength: number, skippedRow?: number) {
    spend();
    const valueRow = skippedRow !== undefined && amountLane && inValueColumn(rows[skippedRow].cells[0].x, amountLane) ? skippedRow : undefined;
    labels.push({ ...line, text, prior, prefixLength, valueRow, interrupted: skippedRow !== undefined });
    if (prior.length >= 5 || text.length > 110) return;
    const partial = namedExcesses && (prior.length >= 2 || skippedRow === undefined) && /^[mn]/i.test(text) ? namedExcessKey(text) : "";
    const knownPrefix = partial && namedExcessLabels.some((name) => name.length > partial.length && name.startsWith(partial));
    if (prior.length >= 2 && !knownPrefix) return;
    let nextRow = line.row + 1;
    // A right-only baseline can interrupt the label. It is eligible as a value only inside a confirmed column.
    if (knownPrefix && skippedRow === undefined && rows[nextRow] &&
      rows[nextRow].cells[0].x > origin + 36 && rows[line.row].y - rows[nextRow].y <= 12) {
      skippedRow = nextRow++;
    }
    const next = rows[nextRow];
    if (!next || rows[row].y - next.y > (prior.length >= 2 ? 25 * (prior.length + 1) : 52) || rows[line.row].y - next.y > 25) return;
    const start = firstCellAt(next.cells, origin - 12);
    if (!next.cells[start] || next.cells[start].x > origin + 36) return;
    for (const fragment of nearby(next.cells, start, 32)) {
      collect({ row: nextRow, start, end: fragment.end }, text + " " + fragment.text, [...prior, line], text.length, skippedRow);
    }
  }
  for (const fragment of nearby(rows[row].cells, column, 32)) {
    collect({ row, start: column, end: fragment.end }, fragment.text, [], 0);
  }
  return labels;
}

function labelMatch(pattern: RegExp, label: PositionedLabel) {
  const match = pattern.exec(label.text);
  return match && match[1].length > label.prefixLength ? match : null;
}

function extendValue(rows: Row[], row: number, origin: number, text: string, left: number, right: number, stopAtLabel = false) {
  const values = [text];
  for (let next = row + 1; next <= row + 2 && rows[next] && rows[next - 1].y - rows[next].y <= 25 && text.length <= 80; next++) {
    const cells = rows[next].cells;
    const start = firstCellAt(cells, left);
    const cell = cells[start];
    if (stopAtLabel && start > 0 || !cell || cell.x < origin - 14 || cell.x > origin + 16 || cell.x >= right || text.length + cell.text.length > 80) break;
    text += ` ${cell.text}`;
    values.push(text);
  }
  return values;
}

function offsetValueRow(rows: Row[], row: number, lane: SelectionLane): LabelLine | undefined {
  const next = rows[row + 1];
  if (!next || !inValueColumn(next.cells[0].x, lane)) return;
  const distance = rows[row].y - next.y;
  if (distance > 12) return;
  const following = rows[row + 2];
  if (following && following.cells[0].x < lane.left && next.y - following.y <= distance) return;
  return { row: row + 1, start: 0, end: -1 };
}

function additionalAmounts(cells: Cell[], index: number, fragments: { text: string; end: number }[], lane: SelectionLane, boundary: number) {
  const primary = fragments.find(({ text }) => nonNegativeMoney(amiCurrency(text).replace(hazardTax, "").trim()) !== undefined);
  if (!primary) return [];
  const alternatives: Cell[] = [];
  for (const cell of cells.slice(primary.end + 1, index + 5)) {
    if (!inValueColumn(cell.x, lane) || cell.x >= boundary || nonNegativeMoney(amiCurrency(cell.text)) === undefined) break;
    alternatives.push(cell);
  }
  return alternatives;
}

function stackedValues(rows: Row[], label: LabelLine, tolerance: number, gap: number, boundary = Infinity, multiline = false, left = -Infinity, locate?: Locate) {
  const next = rows[label.row + 1];
  if (!next || rows[label.row].y - next.y > 25) return [];
  const x = rows[label.row].cells[label.start].x;
  const index = firstCellAt(next.cells, Math.max(left, x - 16));
  if (!next.cells[index] || next.cells[index].x > x + tolerance || next.cells[index].x >= boundary) {
    if (locate) for (const cell of next.cells.slice(Math.max(0, index - 1), index + 3)) locate(cell.text, label.row + 1, cell.x, true);
    return [];
  }
  return nearby(next.cells, index, gap).filter(({ end }) => next.cells[end].x < boundary).flatMap(({ text }) => {
    const values = multiline ? extendValue(rows, label.row + 1, next.cells[index].x, text, left, boundary) : [text];
    if (locate) for (const value of values) locate(value, label.row + 1, next.cells[index].x);
    return values;
  });
}

function positionedValues(rows: Row[], label: PositionedLabel, inline: string, {
  lane, gap = 65, stackedOffset = 16, valueBoundary = Infinity, allowTaxQualifier = false, multiline = false, locate, related,
}: { lane?: SelectionLane; gap?: number; stackedOffset?: number; valueBoundary?: number; allowTaxQualifier?: boolean;
  multiline?: boolean; locate?: Locate; related?: "amount" | "answer" } = {}) {
  if (inline && !lane) {
    const x = rows[label.row].cells[label.end].x;
    const values = multiline ? extendValue(rows, label.row, x, inline, -Infinity, valueBoundary) : [inline];
    if (locate) for (const value of values) locate(value, label.row, x);
    return values;
  }
  const inLane: string[] = [];
  const lines: LabelLine[] = [label, ...[...label.prior].reverse()];
  if (related === "amount" && label.valueRow !== undefined) lines.push({ row: label.valueRow, start: 0, end: -1 });
  const offset = lane && related && offsetValueRow(rows, label.row, lane);
  if (offset) lines.push(offset);
  for (const line of lines) {
    if (line === offset && inLane.length) break;
    const cells = rows[line.row].cells;
    const index = lane
      ? cells.findIndex(({ x }, column) => column > line.end && x >= lane.left && x <= lane.right)
      : line.end + 1;
    if (locate && (lane || valueBoundary !== Infinity)) {
      for (const cell of cells.slice(line.end + 1, line.end + 5)) {
        if (allowTaxQualifier && hazardTax.test(cell.text)) continue;
        if (cell.x >= valueBoundary || lane && (cell.x < lane.left || cell.x > lane.right)) locate(cell.text, line.row, cell.x, true);
      }
    }
    if (index < 0 || !cells[index] || cells[index].x >= valueBoundary) continue;
    const fragments = nearby(cells, index, gap).filter(({ end }) =>
      cells[end].x <= (lane?.right ?? Infinity) && cells[end].x < valueBoundary ||
      allowTaxQualifier && end > index && hazardTax.test(cells[end].text));
    const values = fragments.flatMap(({ text }) => multiline
      ? extendValue(rows, line.row, cells[index].x, text, lane?.left ?? -Infinity, Math.min(valueBoundary, lane?.right ?? Infinity), related === "answer")
      : [text]);
    if (locate) for (const value of values) locate(value, line.row, cells[index].x);
    if (lane && related === "amount") {
      for (const alternative of additionalAmounts(cells, index, fragments, lane, valueBoundary)) {
        locate?.(alternative.text, line.row, alternative.x);
        values.push(alternative.text);
      }
    }
    if (lane) inLane.push(...values);
    else if (values.length) return values;
  }
  return lane ? inLane : stackedValues(rows, label, stackedOffset, gap, valueBoundary, multiline, -Infinity, locate);
}

function periodDates(text: string) {
  const pair = /^(?:from\s*:?\s+)?(.+?)(?:\s+(?:to\s*:?|-)\s+|\s*[–—]\s*)(.+)$/i.exec(text);
  if (!pair) return null;
  const start = scheduleDate(pair[1]), end = scheduleDate(pair[2]);
  return start && end ? { start, end } : null;
}

const selectedValue = /^(added to (?:(?:your|the|this) )?policy|selected|included in (?:(?:your|the) )?policy)\s*[:–]?\s*(.+)$/i;
function benefitAnswer(raw: string, selectionTable: boolean) {
  const selected = selectedValue.exec(raw);
  if (!selectionTable && !selected) return null;
  const answer = selected?.[2] ?? raw;
  const qualified = /^(yes|no)\s*[-–;:]\s*(.+)$/i.exec(answer);
  const flag = qualified?.[1] ?? answer;
  const value = yesNo(flag);
  return value ? { value, flag, selected: selected?.[1], condition: qualified && benefitCondition(qualified[2]) } : null;
}

const reviewValue = (field: ScheduleField, input: string) => scheduleRules[field].parse(input.trim());
export { reviewValue };
const amendmentFields = new Set<ScheduleField>(["amendmentDate", "amendmentAmount", "adjustedPremium"]);

export function readHouseSchedule(textPages: readonly (readonly TextItem[])[], progress?: ScheduleProgress, probe?: ScheduleProbe): ScheduleRead {
  let operations = 0;
  let limit = 0;
  function stage(next: ScheduleStage, allowance = 0) {
    progress?.(next, operations);
    limit = operations + allowance;
  }
  function spend() {
    if (++operations > limit) throw new ScheduleWorkLimit();
  }
  try {
    return extractSchedule(textPages, stage, spend, probe);
  } catch (error) {
    if (error instanceof ScheduleWorkLimit) return { issue: "complexity" };
    throw error;
  } finally {
    progress?.(null, operations);
  }
}

function candidateShape(raw: string) {
  if (raw.length > 200) return "text";
  if (/^(?:yes|no)(?:$|\s*[-–;:])/i.test(raw) || /\b(?:selected|added to policy)\s*[:–]?\s*(?:yes|no)$/i.test(raw)) return "yes-no";
  if (/\b\d{1,2}\s*\/\s*\d{1,2}\/|\b\d{1,2} [a-z]{3,9} \d{4}\b|\b\d{4}-\d{2}-\d{2}\b/i.test(raw)) return "date";
  return /^(?:NZD\s*|\$|\d[\d,.]*\s*$)/i.test(raw) ? "amount" : "text";
}

function candidateTrace(probe: ScheduleProbe | undefined, field: ScheduleField, page: number, rows: Row[], label: PositionedLabel) {
  if (process.env.NODE_ENV === "production" || !probe?.fields.some((target) => target === field)) return;
  const anchor = label.prior[0] ?? label;
  const origin = rows[anchor.row].cells[anchor.start].x;
  const locations = new Map<string, CandidatePosition>();
  const locate: Locate = (raw, row, x, excluded) => {
    const position = { rowOffset: row - anchor.row, horizontalOffset: Math.round(Math.max(-2400, Math.min(2400, x - origin)) / 12) * 12 };
    if (excluded) probe.candidate(field, page, "outside-value-column", candidateShape(raw), position);
    else if (!locations.has(raw)) locations.set(raw, position);
  };
  return {
    locate,
    consider(raw: string, reason: "accepted" | "format-rejected" | "selection-context-missing" | "inline-value-rejected") {
      probe.candidate(field, page, reason, candidateShape(raw), locations.get(raw));
    },
    missing(reason: "no-candidate" | "amount-column-unconfirmed" = "no-candidate") { probe.candidate(field, page, reason); },
  };
}

function extractSchedule(textPages: readonly (readonly TextItem[])[], stage: (next: ScheduleStage, allowance?: number) => void, spend: Spend, probe?: ScheduleProbe): ScheduleRead {
  stage("layout");
  const pages = textPages.map(visualRows);
  if (process.env.NODE_ENV !== "production" && probe) for (const [index, items] of textPages.entries()) {
    const page = index + 1;
    const retainedItems = items.filter(({ str, transform: [, b, c, , x, y], width }) => str.trim() &&
      [x, y, width].every(Number.isFinite) && b === 0 && c === 0).length;
    probe.page({ page, textItems: items.length, retainedItems, visualRows: pages[index].length, rawProbeLimited: items.length > 2500 });
    for (const { str } of items.slice(0, 2500)) {
      if (str.length > 200) continue;
      const text = str.trim();
      if (positionedPeriod.test(text)) probe.rawLabel("startDate", page);
      for (const field of probe.fields) if (positionedMatchers[field].test(text)) probe.rawLabel(field, page);
    }
  }
  // Dense title-like rows can generate many overlapping paths even at a fixed depth.
  stage("classification", 250_000);
  const identity = classify(pages, spend);
  if ("issue" in identity) return { issue: identity.issue };
  stage("fields", 2_000_000);
  const document: PolicyDocument = { kind: "schedule", id: "ami-home-schedule" };
  const reference = (page: number, excerpt: string): PageReference => ({ page, document, excerpt });
  const candidates = new Map<string, Map<string, Candidate>>();
  const recognised = new Map<ScheduleField, PageReference>();
  function recognise(field: ScheduleField, page: number, label: string) {
    if (!recognised.has(field)) recognised.set(field, reference(page, label));
  }
  function record(field: string, value: string, page: number, excerpt: string) {
    const existing = candidates.get(field) ?? new Map<string, Candidate>();
    const prior = existing.get(value);
    if (prior && prior.evidence.length < 4 && !prior.evidence.some((source) => source.page === page && source.excerpt === excerpt)) {
      existing.set(value, { value, evidence: [...prior.evidence, reference(page, excerpt)] });
    } else if (!prior && existing.size < 4) existing.set(value, { value, evidence: [reference(page, excerpt)] });
    candidates.set(field, existing);
  }

  for (const [pageIndex, rows] of pages.entries()) {
    const page = pageIndex + 1;
    let section: Section = "overview";
    let selectionTable = false;
    let selectionLane: SelectionLane | undefined;
    let requireSelectionColumn = false;
    let labelledPeriod: { row: number; excerpt: string } | undefined;
    let descriptionColumn = Infinity;
    let descriptionBoundsAmount = false;
    let amountLane: SelectionLane | undefined;
    let answerLane: SelectionLane | undefined;
    let exampleColumn = false;
    const hazardContinuations = new Set<Cell>();
    const wrappedExcessRows = new Set<number>();
    for (const [index, row] of rows.entries()) {
      const heading = headingSections.find(([pattern, type]) => (row.cells.length === 1 || type === "options") &&
        !(type === "excess" && wrappedExcessRows.has(index) && /^excess$/i.test(row.cells[0].text)) && pattern.test(row.cells[0].text));
      if (heading) {
        if (section !== "generic" || heading[1] !== "options" && heading[0] !== homeExcessHeading) section = heading[1];
        requireSelectionColumn = section === "options" && homeBenefitsHeading.test(row.cells[0].text);
        selectionTable = section === "options" && /(?:added to|on) (?:your|the|this) policy/i.test(row.cells[0].text);
        selectionLane = undefined;
        labelledPeriod = undefined;
        descriptionColumn = Infinity;
        descriptionBoundsAmount = false;
        amountLane = undefined;
        answerLane = undefined;
        exampleColumn = false;
      }
      if (scheduleRules.naturalHazards.sections.includes(section)) {
        if (row.cells.slice(1).some(({ text }) => exampleHeader.test(text))) exampleColumn = true;
        const header = row.cells.find(({ text }) => descriptionHeader.test(text));
        const amount = row.cells.slice(1).find(({ text }) => amountHeader.test(text));
        const table = amountTableHeader.test(row.cells[0].text) || header && row.cells.some(({ x, text }) =>
          x < header.x && (amountTableHeader.test(text) || amountHeader.test(text)));
        if (header && table) {
          descriptionColumn = header.x - 12;
          descriptionBoundsAmount = row.cells.length === 2 && row.cells[1] === header;
          amountLane = undefined;
        }
        if (amount && amount.x < descriptionColumn && table) {
          const nextColumn = row.cells.find(({ x }) => x > amount.x);
          amountLane = { left: amount.x - 22, right: Math.min(amount.x + 110, descriptionColumn, (nextColumn?.x ?? Infinity) - 12) };
        }
      }
      if (section === "home" && questionHeader.test(row.cells[0].text)) {
        const answer = row.cells.slice(1).find(({ text }) => answerHeader.test(text));
        if (answer) {
          const nextColumn = row.cells.find(({ x }) => x > answer.x);
          answerLane = { left: answer.x - 16, right: Math.min(answer.x + 150, (nextColumn?.x ?? Infinity) - 12) };
        }
      }
      if (section !== "generic" && row.cells.some(({ text }) => /^optional (?:benefits|cover)$/i.test(text)) &&
        row.cells.some(({ text }) => selectionColumn.test(text))) {
        section = "options";
      }
      if (section === "options") {
        const header = row.cells.find((cell, column) => /^[asiy]/i.test(cell.text) && positionedLabels(rows, index, column, spend).some(({ text }) =>
          requireSelectionColumn ? addedToPolicyColumn.test(text) :
            selectionColumn.test(text) && (!/^included$/i.test(text) || benefitHeader.test(row.cells[0].text)) ||
            column > 0 && benefitHeader.test(row.cells[0].text) && labelledSelection.test(text)));
        if (header) {
          selectionTable = true;
          // A standalone heading describes the whole table and has no value column.
          const nextColumn = row.cells.find(({ x }) => x > header.right + 8);
          selectionLane = row.cells.length > 1 || header.x > (rows[index - 1]?.cells[0].x ?? header.x) + 30
            ? { left: header.x - 12, right: Math.min(header.x + 65, (nextColumn?.x ?? Infinity) - 8) } : undefined;
        }
      }
      for (const [column, cell] of row.cells.entries()) {
        const footer = issuedFooter.exec(cell.text);
        const issuedOn = footer && date(footer[2]);
        if (footer && issuedOn && /^HOM[A-Z0-9]*\s+issued at\b/i.test(cell.text)) record("issueDate", issuedOn, page, footer[0]);
        if (process.env.NODE_ENV !== "production" && probe && cell.text.length <= 200) for (const field of probe.fields) {
          if ((section === "generic" || cell.x >= descriptionColumn || !scheduleRules[field].sections.includes(section) ||
            field === "amendmentDate" && !identity.title.amended) && positionedMatchers[field].test(cell.text)) {
            probe.label(field, page, false);
            probe.candidate(field, page, "section-excluded");
          }
        }
        if (section === "generic" || cell.x >= descriptionColumn) continue;
        const namedExcesses = scheduleRules.methExcess.sections.includes(section);
        const first = namedExcesses && !amountLane && descriptionColumn === Infinity && !exampleColumn && column === 0 &&
          /^[mn]/i.test(cell.text) ? namedExcessKey(cell.text) : "";
        const alignedLane = first && (first.startsWith("nhcover") || namedExcessLabels.some((name) => name.startsWith(first) || first.startsWith(name)))
          ? alignedAmountColumn(rows, index, cell.x, wrappedExcessRows, spend) : undefined;
        const labels = positionedLabels(rows, index, column, spend, namedExcesses, amountLane ?? alignedLane);
        if (section === "overview") {
          for (const label of labels) {
            const match = labelMatch(positionedPeriod, label);
            if (!match) continue;
            recognise("startDate", page, match[1]);
            recognise("endDate", page, match[1]);
            if (process.env.NODE_ENV !== "production") probe?.label("startDate", page, true);
            if (!match[2]) labelledPeriod = { row: label.row, excerpt: match[1] };
            const trace = candidateTrace(probe, "startDate", page, rows, label);
            const values = positionedValues(rows, label, match[2], { gap: 120, stackedOffset: 48, multiline: true, locate: trace?.locate });
            if (!values.length) trace?.missing();
            for (const raw of values) {
              const dates = periodDates(raw);
              if (process.env.NODE_ENV !== "production") trace?.consider(raw, dates ? "accepted" : "format-rejected");
              if (!dates) continue;
              const excerpt = `${match[1]} · ${raw}`;
              record("startDate", dates.start, page, excerpt);
              record("endDate", dates.end, page, excerpt);
            }
          }
          if (labelledPeriod && index > labelledPeriod.row && index - labelledPeriod.row <= 6 &&
            rows[labelledPeriod.row].y - row.y <= 105) {
            for (const field of ["startDate", "endDate"] as const) {
              for (const label of labels) {
                const match = labelMatch(periodColumns[field], label);
                if (!match) continue;
                const cells = rows[label.row].cells;
                const otherField = field === "startDate" ? "endDate" : "startDate";
                const origin = cells[label.start].x;
                const otherHeader = cells.find(({ text }) => periodColumns[otherField].test(text));
                const divider = otherHeader ? (origin + otherHeader.x) / 2 : origin;
                const boundary = otherHeader && otherHeader.x > origin ? divider : Infinity;
                const left = otherHeader && otherHeader.x < origin ? divider : -Infinity;
                const beside = nearby(cells, label.end + 1, 40).filter(({ end }) => cells[end].x < boundary);
                const trace = candidateTrace(probe, field, page, rows, label);
                if (trace) {
                  if (match[2]) trace.locate(match[2], label.row, origin);
                  for (const { text } of beside) trace.locate(text, label.row, cells[label.end + 1].x);
                }
                const dateCandidates = [match[2], ...beside.map(({ text }) => text),
                  ...stackedValues(rows, label, 48, 40, boundary, true, left, trace?.locate)];
                if (trace && !dateCandidates.some(Boolean)) trace.missing();
                const raw = dateCandidates.find((candidate) => {
                  const valid = scheduleDate(candidate);
                  if (process.env.NODE_ENV !== "production" && candidate) trace?.consider(candidate, valid ? "accepted" : "format-rejected");
                  return valid;
                }) || "";
                const value = scheduleDate(raw);
                if (value) record(field, value, page, `${labelledPeriod.excerpt} · ${match[1]} · ${raw}`);
              }
            }
          }
        }
        for (const field of positionedFields) {
          const rule = scheduleRules[field];
          if (!rule.sections.includes(section) || field === "amendmentDate" && !identity.title.amended) continue;
          if ((field === "hazardExcess" || field === "nhiExcess") && hazardContinuations.has(cell)) continue;
          for (const label of labels) {
            const match = labelMatch(positionedMatchers[field], label);
            if (!match) continue;
            if (field === "naturalHazards" && /^excess\b/i.test(match[2])) {
              if (process.env.NODE_ENV !== "production" && probe) {
                probe.label(field, page, false);
                probe.candidate(field, page, "label-suffix-excluded");
              }
              continue;
            }
            const occupancyQuestion = field === "occupancy" && /^wholivesinthehome\??$/.test(compact(match[1]));
            const targetAmount = field === "naturalHazards" || field === "nonNhiExcess" || field === "methExcess";
            const lane = section === "options" ? selectionLane : occupancyQuestion ? answerLane :
              targetAmount ? amountLane ?? alignedLane : rule.kind === "money" ? amountLane : undefined;
            const qualifiedCover = field === "naturalHazards" && compact(match[1]) === "nhcover(excludinggst)";
            function parseValue(text: string) {
              const raw = targetAmount ? amiCurrency(text) : occupancyQuestion ? text.replace(/^answer\s*:\s*/i, "").replace(/\.$/, "") : text;
              const value = qualifiedCover ? hazardExcludingGst(raw) : rule.parse(raw);
              return occupancyQuestion && (value === "Yes" || value === "No") ? undefined : value;
            }
            const multiline = rule.kind === "date" || field === "occupancy";
            const inlineAmount = !occupancyQuestion && (lane || qualifiedCover) && section !== "options" && label.start === label.end && parseValue(match[2]);
            if (lane && section !== "options" && match[2] && !inlineAmount) {
              if (process.env.NODE_ENV !== "production" && probe) {
                probe.label(field, page, false);
                const trace = candidateTrace(probe, field, page, rows, label);
                trace?.locate(match[2], label.row, rows[label.row].cells[label.end].x);
                trace?.consider(match[2], "inline-value-rejected");
              }
              continue;
            }
            if (rule.kind === "money" && label.prior.length) wrappedExcessRows.add(label.row);
            if ((field === "specialHazardExcess" || field === "nonNhiExcess") && label.prior.length) {
              for (const part of [...label.prior.slice(1), label]) hazardContinuations.add(rows[part.row].cells[part.start]);
            }
            recognise(field, page, match[1]);
            if (process.env.NODE_ENV !== "production") probe?.label(field, page, true);
            const trace = candidateTrace(probe, field, page, rows, label);
            if (inlineAmount) trace?.locate(match[2], label.row, rows[label.row].cells[label.end].x);
            // A detached amount needs a bounded value area. A lone amount to the right may be an example.
            const extendedExcess = (field === "nonNhiExcess" || field === "methExcess") && (label.prior.length >= 4 || label.interrupted);
            const unconfirmedAmount = !inlineAmount && !lane && (extendedExcess || qualifiedCover && !descriptionBoundsAmount);
            const rawValues = inlineAmount ? [match[2]] : unconfirmedAmount ? [] : positionedValues(rows, label, match[2], {
              lane,
              gap: field === "naturalHazards" ? 120 : section === "options" ? 34 : 65,
              stackedOffset: rule.kind === "date" ? 48 : 16,
              valueBoundary: descriptionColumn,
              allowTaxQualifier: field === "naturalHazards",
              multiline,
              locate: trace?.locate,
              related: targetAmount ? "amount" : occupancyQuestion ? "answer" : undefined,
            });
            if (process.env.NODE_ENV !== "production" && !rawValues.length) trace?.missing(unconfirmedAmount ? "amount-column-unconfirmed" : "no-candidate");
            if (multiline) rawValues.reverse();
            for (const raw of rawValues) {
              if (section === "options") {
                const noSelectionContext = requireSelectionColumn && !selectionLane;
                const option = noSelectionContext ? null : benefitAnswer(raw, selectionTable);
                if (process.env.NODE_ENV !== "production") trace?.consider(raw, option ? "accepted" : noSelectionContext || !selectionTable && !selectedValue.test(raw) ? "selection-context-missing" : "format-rejected");
                if (!option) continue;
                record(field, option.value, page, `${match[1]} · ${option.selected ? option.selected + " · " : ""}${option.flag}`);
                if (option.condition) record(`${field}:condition`, option.condition, page, `${match[1]} · ${option.condition}`);
              } else {
                const dateCandidate = field === "startDate" || field === "amendmentDate" ? associatedDate(raw, field) : null;
                const value = dateCandidate === null ? parseValue(raw) : dateCandidate?.value;
                if (process.env.NODE_ENV !== "production") trace?.consider(raw, value !== undefined ? "accepted" : "format-rejected");
                if (value !== undefined) {
                  record(field, value, page, `${match[1]} · ${dateCandidate?.evidence ?? raw}`);
                  if (multiline) break;
                }
              }
            }
          }
        }
        const next = following(rows, index, cell);
        for (const field of scheduleFields) {
          const rule = scheduleRules[field];
          if (positionedFieldSet.has(field) || !rule.sections.includes(section) || (amendmentFields.has(field) && !identity.title.amended)) continue;
          if (field === "specialExcess" && hazardContinuations.has(cell)) continue;
          let matched = matchers[field].exec(cell.text);
          let rawValues = matched ? valuesBeside(rows, index, column, matched[2]) : [];
          if (next && (!matched || !rawValues.some((raw) => rule.parse(raw)))) {
            const wrapped = matchers[field].exec(`${cell.text} ${next.text}`);
            if (wrapped && wrapped[1].length > cell.text.length) {
              matched = wrapped;
              rawValues = wrapped[2] ? [wrapped[2]] : row.cells[column + 1]
                ? valuesBeside(rows, index, column, "") : valuesBeside(rows, index + 1, rows[index + 1].cells.indexOf(next), "");
            }
          }
          if (!matched) continue;
          recognise(field, page, matched[1]);
          for (const [index, raw] of rawValues.entries()) {
            const value = rule.parse(raw);
            if (index === 0 && value === undefined) break;
            if (value !== undefined) record(field, value, page, `${matched[1]} · ${raw}`);
          }
        }
      }
    }
  }

  function read(field: string, label?: PageReference): PolicyField<string> {
    const found = [...(candidates.get(field)?.values() ?? [])];
    // Trying nearby fragments can first yield the amount and then the same
    // amount with its printed GST qualifier. Keep the more complete reading.
    const values = field === "naturalHazards" ? found.filter(({ value }) =>
      !found.some((candidate) => candidate.value === `${value} excluding GST` || candidate.value === `${value} including GST`)) : found;
    const [first, second, ...others] = values;
    if (first && second) return { status: "conflicting", candidates: [first, second, ...others] };
    if (first) return { status: "explicit", ...first, userReview: "pending" };
    if (label) return { status: "unreadable", evidence: [label] };
    return { status: "not-found", searched: [document] };
  }
  stage("validation");
  return { schedule: {
    amended: identity.title.amended,
    provider: { brand: "AMI", legalInsurer: "IAG New Zealand Limited" },
    brand: reference(identity.brand.page, identity.brand.text),
    issuer: reference(identity.issuer.page, identity.issuer.text),
    title: reference(1, identity.title.text),
    ...(identity.amendment && { amendment: reference(identity.amendment.page, amendmentStatement) }),
    fields: Object.fromEntries(scheduleFields.map((field) => [field, read(field, recognised.get(field))])) as HouseSchedule["fields"],
    conditions: Object.fromEntries(benefitFields.map((field) => [field, read(`${field}:condition`)])),
  } };
}
