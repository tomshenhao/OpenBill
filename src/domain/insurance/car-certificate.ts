import { z } from "zod";
import { parseNzdCents } from "../nzd.ts";
import { classificationText, hasIagDisclosure } from "./ami-insurer-disclosure.ts";
import { visualRows, type Cell, type LayoutTextItem, type Row } from "./pdf-layout.ts";
import type { PageReference, PolicyDocument, PolicyField } from "./policy-reader.ts";

export const carChoices = {
  cover: ["comprehensive", "thirdParty", "fireTheft"],
  basis: ["agreed", "market"],
  currency: ["NZD", "AUD", "USD"],
  interestedParty: ["stated", "none"],
} as const;
export const carDateFields = ["issueDate", "startDate", "endDate"] as const;
export const carFields = [
  "cover", "vehicleDescription", "year", "make", "model", "startDate", "endDate", "basis", "sumInsured",
  "currency", "interestedParty", "issueDate", "registration",
] as const;
export type CarField = (typeof carFields)[number];
type Fact = Extract<PolicyField<string>, { status: "explicit" | "not-found" | "unreadable" | "conflicting" }>;
export type CarCertificate = {
  kind: "currency-certificate";
  brand: { value: "AMI"; evidence: PageReference };
  insurer: { value: "IAG New Zealand Limited"; evidence: PageReference };
  identity: PageReference;
  fields: Record<CarField, Fact>;
  sumInsuredHasDollarSign: boolean;
};
export type CarRead = { certificate: CarCertificate } | { issue: "unsupported" };
export type CarPage = { items: readonly LayoutTextItem[]; bottom: number; top: number };
export type CarClassificationGate = "page-count" | "no-visual-text" | "conflicting-provider" | "unsupported-heading" |
  "missing-car-heading" | "missing-certificate-heading" | "missing-ami-template" | "missing-policy-details" | "missing-iag-disclosure";
export type CarClassificationTrace = {
  carHeadingDetected: boolean;
  certificateHeadingDetected: boolean;
  iagPhraseDetected: boolean;
  iagDisclosureAccepted: boolean;
  footerIncluded: boolean;
  failedGate: CarClassificationGate | null;
};

const isoDate = z.iso.date();
const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
function calendarDate(raw: string) {
  const value = raw.replace(/(?:\s+(?:at\s+)?(?:midnight|12\s*:\s*00\s*a\.?\s*m\.?|00:00)|T00:00)$/i, "");
  if (isoDate.safeParse(value).success) return value;
  const numeric = /^(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})$/.exec(value);
  const written = /^(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec) (\d{4})$/i.exec(value);
  const match = numeric ?? written;
  if (!match) return;
  const month = numeric ? match[2] : String(months.indexOf(match[2].slice(0, 3).toLowerCase()) + 1);
  const date = [match[3], month.padStart(2, "0"), match[1].padStart(2, "0")].join("-");
  if (isoDate.safeParse(date).success) return date;
}

const currencyMarker = /^(?:(NZD|AUD|USD)(?:\s*\$)?(?=\s|\d|$)|(NZ\$|AU\$|US\$|\$))\s*/i;
const currencyCodes: Readonly<Record<string, string>> = { "NZ$": "NZD", "AU$": "AUD", "US$": "USD" };
function amount(raw: string) {
  const number = raw.replace(currencyMarker, "");
  if (!/^[\d.]/.test(number)) return;
  const cents = parseNzdCents(number);
  if (cents !== null && cents > 0) return (cents / 100).toFixed(2);
}
const cover = (raw: string) => /^(?:comprehensive|full cover)(?: car insurance)?$/i.test(raw) ? "comprehensive" :
  /^third party(?: only)?$/i.test(raw) ? "thirdParty" :
  /^third party,? fire (?:and|&) theft$/i.test(raw) ? "fireTheft" : undefined;
const basis = (raw: string) => /^agreed value$/i.test(raw) ? "agreed" : /^market value$/i.test(raw) ? "market" : undefined;
const registration = (raw: string) => /^[A-Z0-9]{2,8}$/i.test(raw) && !/^(?:unknown|none|null|pending|unlisted)$/i.test(raw) ? raw.toUpperCase() : undefined;
const year = (raw: string) => /^(?:18|19|20)\d{2}$/.test(raw) ? raw : undefined;
const vehicleText = (raw: string) => /^[\p{L}\d][\p{L}\d .+'’&/-]{0,63}$/u.test(raw) &&
  /\p{L}/u.test(raw) && !/\b[A-Z0-9]{12,}\b|\b(?:policy number|vin|chassis|registration|address|insured name)\b|^(?:not (?:stated|provided)|unknown|none)$/i.test(raw) ? raw : undefined;
const currency = (raw: string) => /^(?:NZD|AUD|USD)$/i.test(raw) ? raw.toUpperCase() :
  /^(?:NZ|New Zealand) dollars?$/i.test(raw) ? "NZD" : currencyCodes[raw.toUpperCase()];
const party = (raw: string) => /^(?:none(?: (?:declared|listed|noted|stated))?|no(?: interested part(?:y|ies))?|nil|not applicable|n\/a)$/i.test(raw) ? "none" :
  raw && !/^(?:not (?:stated|provided)|unknown|[-–—]+)$/i.test(raw) ? "stated" : undefined;

const rules: Record<CarField, readonly [RegExp, (value: string) => string | undefined]> = {
  cover: [/(?:cover level|(?:(?:car )?insurance |policy )?cover(?: type)?|type of cover|insurance type)/i, cover],
  vehicleDescription: [/(?:insured vehicle|vehicle (?:description|make and model)|vehicle|(?:car )?description|make and model)/i, vehicleText],
  year: [/(?:vehicle year|year(?: of manufacture)?)/i, year],
  make: [/(?:vehicle )?make/i, vehicleText],
  model: [/(?:vehicle )?model/i, vehicleText],
  issueDate: [/(?:certificate issue date|certificate issued|issue date|date of issue|date issued|issued on)/i, calendarDate],
  startDate: [/(?:(?:policy |cover )?effective (?:date|from)|cover effective|(?:policy|cover) start(?: date|s)?|(?:insurance|cover) commencement date|cover from)/i, calendarDate],
  endDate: [/(?:(?:policy|cover) (?:end(?: date|s)?|expiry(?: date)?|expires)|expiry date|cover to)/i, calendarDate],
  registration: [/(?:(?:vehicle )?registration(?: (?:number|no\.?|plate))?|rego|number plate)/i, registration],
  interestedParty: [/(?:(?:financially )?interested part(?:y|ies)|finance company)/i, party],
  basis: [/(?:valuation(?: basis| type)?|(?:vehicle )?value basis|basis of (?:cover|valuation))/i, basis],
  sumInsured: [/(?:(?:vehicle )?sum insured|insured vehicle value|vehicle insured value)/i, amount],
  currency: [/(?:currency|currency code)/i, currency],
};

const policyHeading = /^(?:your )?(?:(?:policy|insurance|certificate) (?:details|information)|insured vehicle details|vehicle details|cover details)$/i;
const otherSection = /^(?:notes|important information|premium(?: details| summary| breakdown)?|excess(?:es| details)?|claims?|payment details|policy wording|optional benefits|declarations|conditions)$/i;
const carTitle = /^(?:your |AMI )?Car Insurance$/i;
const certificateTitle = /^(?:AMI )?Certificate of Currency$/i;
const combinedTitle = /^(?:(?:Your |AMI )?Car Insurance\s*(?:[-–—:]\s*)?(?:AMI )?Certificate of Currency|(?:AMI )?Certificate of Currency\s*(?:[-–—:]\s*)?(?:Your |AMI )?Car Insurance)$/i;
const wrongTitle = /^(?:(?:your |AMI )?(?:home|house|contents(?: plus)?|(?:standard|premier) contents|travel|motorcycle|classic car|commercial vehicle|landlord|boat) insurance\b|(?:your |AMI )?(?:renewal|amended|policy schedule|certificate of insurance|insurance quote|tax invoice)\b)/i;
const otherBrand = /^(?:State|Tower|AA|NZI|Vero|Westpac)(?: (?:Car|Motor))? Insurance\b/i;
const provider = /^(?:(?:insurance )?provider|insurance brand|legal insurer|insurer)\s*:\s*(.+)$/i;
const providerLabel = /^(?:(?:insurance )?provider|insurance brand|legal insurer|insurer)$/i;
const amiProvider = /^(?:AMI(?: Insurance)?|IAG New Zealand Limited(?:\s*\(IAG\))?)\.?$/i;
const legalFooter = /^(?:page \d+(?: (?:of|\/) \d+)?\s+(?:[|–—-]\s*)?)?(?:(?:legal insurer|insurer|underwritten by)\s*:?\s*|AMI(?: Insurance)?(?: \(AMI\))? is a business division of )?IAG New Zealand Limited(?:\s*\(\s*IAG\s*\))?\.?(?:\s+(?:[|–—-]\s*)?page \d+(?: (?:of|\/) \d+)?)?$/i;
const footerMetadata = /^(?:page \d+(?: (?:of|\/) \d+)?|certificate (?:details|information))$/i;
const normal = (text: string) => text.normalize("NFKC").replace(/[\u00ad\u200b\ufeff]/g, "").replace(/\s+/g, " ").trim();
const heading = (text: string) => text.replace(/:\s*$/, "");
const carTemplate = /\b(?:Your|AMI) Car Insurance\b/i;

function headerLines(rows: readonly Row[]) {
  const lines: string[] = [];
  for (const [index, row] of rows.entries()) {
    const first = row.cells[0];
    const line = classificationText(row.cells.map(({ text }) => text).join(" "));
    lines.push(...row.cells.map(({ text }) => classificationText(text)), line);
    let joined = line;
    for (let offset = 1; offset <= 2; offset++) {
      const next = rows[index + offset];
      if (!next || rows[index + offset - 1].y - next.y > 28 || Math.abs(first.x - next.cells[0].x) > 28) break;
      joined += " " + normal(next.cells.map(({ text }) => text).join(" "));
      lines.push(joined);
    }
  }
  return lines;
}

function hasLegalFooter(row: Row) {
  if (hasIagDisclosure(row, legalFooter)) return true;
  const cells: Cell[] = [];
  for (const cell of row.cells) {
    const parts = classificationText(cell.text).split(/\s*\|\s*/);
    const disclosureParts = parts.filter((part) => !footerMetadata.test(part));
    const cellText = parts.length > 1 && disclosureParts.length === 1 && legalFooter.test(disclosureParts[0]) ? disclosureParts[0] : cell.text;
    const previous = cells.at(-1);
    const text = previous ? normal(previous.text + " " + cellText) : "";
    // Join only fragments of the legal name. Metadata in other cells stays separate.
    if (previous && cell.x - previous.right <= 24 && /^IAG(?: New(?: Zealand)?)?$/i.test(normal(previous.text)) &&
      (/^IAG New(?: Zealand)?$/i.test(text) || legalFooter.test(text))) {
      previous.text = text;
      previous.right = Math.max(previous.right, cell.right);
    } else cells.push({ ...cell, text: cellText });
  }
  return hasIagDisclosure({ ...row, cells }, legalFooter);
}

function hasConflictingProvider(row: Row) {
  const cells = row.cells.map(({ text }) => classificationText(text));
  return cells.some((statement, index) => {
    const declared = provider.exec(statement)?.[1]?.split(/\s*\|\s*/)[0] ??
      (providerLabel.test(statement) ? cells[index + 1] : undefined);
    return declared ? !amiProvider.test(declared) : /^IAG New Zealand Limited(?: \(IAG\))? (?:trades|trading) as (?!AMI\b)\S/i.test(statement);
  });
}

type Label = CarField | "agreed" | "market";
const labels = [...carFields.map((field) => [field, rules[field][0]] as const),
  ["agreed", /(?:sum insured \(agreed value\)|agreed value)/i], ["market", /(?:sum insured \(market value\)|market value)/i]] as const;
const rowLabels = labels.map(([field, label]) => ({
  field, matcher: new RegExp(String.raw`^(${label.source})(?:\s*[:–—]\s*(.*)|\s+(.+)|$)$`, "i"),
  exact: new RegExp(`^(?:${label.source})$`, "i"),
}));
const otherLabel = /^(?:policy (?:number|no\.?)|vin|chassis(?: number)?|vehicle identification (?:number|no\.?)|(?:insured|postal|home|street) address|address|(?:insured|customer|policyholder|driver) name|(?:total |annual )?premium|(?:standard |basic )?excess|claim payment|payment due date|document issued|previous policy expiry)\b/i;
const sameLineFields = new Set<Label>(["vehicleDescription", "make", "model", "registration", "interestedParty"]);

function findLabel(row: Row, next: Row | undefined) {
  const first = row.cells[0];
  const firstText = normal(first.text);
  // Prefer a complete label made from neighbouring cells to a shorter inline alias.
  const second = row.cells[1];
  if (second && second.x - first.right <= 22) {
    const joined = firstText + " " + normal(second.text);
    const split = rowLabels.find(({ exact }) => exact.test(heading(joined)));
    if (split) return { field: split.field, inline: "", cells: row.cells.slice(2), row, next };
  }
  const nextCell = next?.cells[0];
  if (next && nextCell && row.y - next.y <= 20 && Math.abs(nextCell.x - first.x) <= 12) {
    const joined = firstText + " " + normal(nextCell.text);
    const split = rowLabels.find(({ exact }) => exact.test(heading(joined)));
    if (split) return { field: split.field, inline: "", cells: [...row.cells.slice(1), ...next.cells.slice(1)], row: next, next: undefined };
  }
  let best: { field: Label; inline: string; length: number } | undefined;
  for (const { field, matcher } of rowLabels) {
    const match = matcher.exec(firstText);
    if (!match || match[1].length <= (best?.length ?? 0)) continue;
    best = { field, inline: (match[2] ?? match[3] ?? "").trim(), length: match[1].length };
  }
  if (best) return { ...best, cells: row.cells.slice(1), row, next };
}

function valueText(match: NonNullable<ReturnType<typeof findLabel>>, allowContinuation = true) {
  const { inline, cells, row, next } = match;
  const fragments = [inline, ...cells.map(({ text }) => normal(text))].filter(Boolean);
  const value = fragments.join(" ");
  if (cells.some((cell, i) => i > 0 && cell.x - cells[i - 1].right > 24) || value.length > 120) return "";
  if (value) return value;
  // A value on the next line must be indented, isolated, and close to its label.
  if (allowContinuation && !sameLineFields.has(match.field) && next?.cells.length === 1 && next.y >= row.y - 20 && next.cells[0].x >= row.cells[0].x + 28) {
    const text = normal(next.cells[0].text);
    if (text.length <= 120 && !otherLabel.test(text) && !rowLabels.some(({ exact }) => exact.test(heading(text)))) return text;
  }
  return "";
}

function labelledDetails(body: readonly Row[]) {
  let first = -1;
  let hasCover = false;
  let hasVehicle = false;
  for (const [index, row] of body.slice(0, 24).entries()) {
    if (row.cells.some(({ text }) => otherSection.test(classificationText(text)))) break;
    const match = findLabel(row, body[index + 1]);
    if (!match) continue;
    if (first === -1 && match.field !== "issueDate") first = index;
    if (match.field === "cover") hasCover ||= !!cover(valueText(match));
    if (match.field === "vehicleDescription") hasVehicle ||= !!vehicleText(valueText(match));
    if (hasCover && hasVehicle) return first;
  }
  return -1;
}

const document: PolicyDocument = { id: "ami-car-certificate", kind: "certificate" };
const reference = (excerpt: string): PageReference => ({ document, page: 1, excerpt });
const evidenceLabels: Record<CarField, string> = {
  cover: "Cover level", vehicleDescription: "Vehicle description", year: "Vehicle year", make: "Vehicle make", model: "Vehicle model",
  issueDate: "Certificate issue date", startDate: "Cover effective date", endDate: "Policy end date", registration: "Vehicle registration",
  interestedParty: "Interested-party field", basis: "Vehicle valuation basis", sumInsured: "Vehicle sum insured", currency: "Vehicle value currency",
};

export function readCarCertificate(pages: readonly CarPage[], trace?: CarClassificationTrace): CarRead {
  const reject = (gate: CarClassificationGate | null): CarRead => {
    if (process.env.NODE_ENV === "development" && trace) trace.failedGate = gate;
    return { issue: "unsupported" };
  };
  if (pages.length !== 1) return reject(process.env.NODE_ENV === "development" ? "page-count" : null);
  const { items, bottom, top } = pages[0];
  const rows = visualRows(items);
  const footerTop = bottom + (top - bottom) * 0.22;
  const body = rows.filter(({ y }) => y > footerTop);
  const firstDetails = body.findIndex(({ cells }) => policyHeading.test(heading(normal(cells[0].text))));
  const labelled = firstDetails < 0 ? labelledDetails(body) : -1;
  const detailsStart = firstDetails < 0 ? labelled : firstDetails;
  const header = headerLines(body.slice(0, detailsStart < 0 ? 14 : Math.min(detailsStart, 14)));
  const carHeadingDetected = header.some((text) => carTitle.test(text) || combinedTitle.test(text));
  const certificateHeadingDetected = header.some((text) => certificateTitle.test(text) || combinedTitle.test(text));
  const footer = rows.filter(({ y }) => y >= bottom && y <= footerTop);
  const iagDisclosureAccepted = footer.some(hasLegalFooter);
  if (process.env.NODE_ENV === "development" && trace) {
    trace.carHeadingDetected = carHeadingDetected;
    trace.certificateHeadingDetected = certificateHeadingDetected;
    trace.iagPhraseDetected = rows.some(({ cells }) => /\bIAG New Zealand Limited\b/i.test(classificationText(cells.map(({ text }) => text).join(" "))));
    trace.iagDisclosureAccepted = iagDisclosureAccepted;
    trace.footerIncluded = footer.length > 0;
  }
  if (!rows.length) return reject(process.env.NODE_ENV === "development" ? "no-visual-text" : null);
  if (header.some((text) => otherBrand.test(text)) || rows.some(hasConflictingProvider)) {
    return reject(process.env.NODE_ENV === "development" ? "conflicting-provider" : null);
  }
  if (header.some((text) => wrongTitle.test(text))) return reject(process.env.NODE_ENV === "development" ? "unsupported-heading" : null);
  if (!carHeadingDetected) return reject(process.env.NODE_ENV === "development" ? "missing-car-heading" : null);
  if (!certificateHeadingDetected) return reject(process.env.NODE_ENV === "development" ? "missing-certificate-heading" : null);
  if (!iagDisclosureAccepted) return reject(process.env.NODE_ENV === "development" ? "missing-iag-disclosure" : null);
  if (!header.some((text) => carTemplate.test(text) || /^AMI(?: Insurance)?$/i.test(text))) {
    return reject(process.env.NODE_ENV === "development" ? "missing-ami-template" : null);
  }
  if (detailsStart < 0) return reject(process.env.NODE_ENV === "development" ? "missing-policy-details" : null);

  const values = new Map<CarField, Set<string>>();
  const bareDollarAmounts = new Set<string>();
  function record(field: CarField, value?: string) {
    const candidates = values.get(field) ?? new Set<string>();
    if (value !== undefined && candidates.size < 3) candidates.add(value);
    values.set(field, candidates);
  }
  let inDetails = false;
  let rejectedContinuation: Row | undefined;
  for (const [index, row] of body.entries()) {
    if (row === rejectedContinuation) continue;
    const first = heading(normal(row.cells[0].text));
    if (firstDetails < 0 && index === detailsStart) inDetails = true;
    if (policyHeading.test(first)) { inDetails = true; continue; }
    if (otherSection.test(first)) { inDetails = false; continue; }
    if (otherLabel.test(first)) continue;
    const match = findLabel(row, body[index + 1]);
    if (!match || (!inDetails && (index >= detailsStart || match.field !== "issueDate"))) continue;
    const { field } = match;
    const raw = valueText(match);
    if (field === "sumInsured" && /^agreed value\s*:/i.test(raw)) {
      const associated = valueText(match, false);
      // An indented continuation cannot become a second, independent valuation row.
      if (!associated) rejectedContinuation = match.next;
      const separateColumn = match.inline && match.cells.length && match.cells[0].x - row.cells[0].right > 24;
      const sameRow = match.row === row && !separateColumn ? associated : "";
      const composite = /^agreed value\s*:\s*(NZ\$|NZD(?:\s*\$)?|\$)\s*(\d[\d,]*(?:\.\d{1,2})?)$/i.exec(sameRow);
      const insured = composite ? amount(composite[2]) : undefined;
      record("sumInsured", insured);
      record("basis", insured ? "agreed" : undefined);
      if (insured && composite) {
        if (composite[1] === "$") bareDollarAmounts.add(insured);
        else record("currency", "NZD");
      }
      continue;
    }
    if (field === "agreed" || field === "market") {
      if (raw && !amount(raw)) { record("basis"); record("sumInsured"); continue; }
      record("basis", field);
      if (!raw) continue;
    }
    if (field === "sumInsured" || field === "agreed" || field === "market") {
      // A parenthetical valuation qualifier is part of the insured-value field.
      const annotated = /^(.*?)\s*\((agreed value|market value)\)$/i.exec(raw);
      const amountText = annotated ? annotated[1].trim() : raw;
      const value = amount(amountText);
      record("sumInsured", value);
      if (value && annotated) record("basis", basis(annotated[2]));
      const marker = value && currencyMarker.exec(amountText);
      if (value && marker) {
        const code = marker[1]?.toUpperCase() ?? currencyCodes[marker[2].toUpperCase()];
        if (code) record("currency", code);
        if (marker[2] === "$") bareDollarAmounts.add(value);
      }
      continue;
    }
    record(field, rules[field][1](raw));
  }
  const fields = {} as Record<CarField, Fact>;
  for (const field of carFields) {
    const evidence = [reference(evidenceLabels[field])] as const;
    const recorded = values.get(field);
    const candidates = [...(recorded ?? [])].map((value) => ({ value, evidence }));
    fields[field] = candidates.length > 1 ? { status: "conflicting", candidates: [candidates[0], candidates[1], ...candidates.slice(2)] } :
      candidates.length ? { status: "explicit", ...candidates[0], userReview: "pending" } :
      recorded ? { status: "unreadable", evidence } : { status: "not-found", searched: [document] };
  }
  return { certificate: {
    kind: "currency-certificate", identity: reference("Car Insurance Certificate of Currency title"),
    brand: { value: "AMI", evidence: reference("Car certificate heading and IAG footer disclosure") },
    insurer: { value: "IAG New Zealand Limited", evidence: reference("IAG legal insurer footer disclosure") }, fields,
    sumInsuredHasDollarSign: fields.sumInsured.status === "explicit" && bareDollarAmounts.has(fields.sumInsured.value),
  } };
}

export type CarReview =
  | { status: "explicit" | "user"; value: string; evidence: readonly PageReference[] }
  | { status: "not-found" | "unreadable" | "conflicting" | "cleared" | "invalid"; evidence: readonly PageReference[] };

export function resolveCarField(field: CarField, source: Fact, draft?: string): CarReview {
  if (draft !== undefined) {
    const raw = draft.trim();
    if (!raw) return { status: "cleared", evidence: [] };
    const options = carChoices[field as keyof typeof carChoices] as readonly string[] | undefined;
    const validAmountInput = field !== "sumInsured" || /^[\d.]/.test(raw);
    const value = options ? options.find((option) => option === raw) :
      validAmountInput && raw.length <= 120 ? rules[field][1](raw) : undefined;
    return value === undefined ? { status: "invalid", evidence: [] } : { status: "user", value, evidence: [] };
  }
  if (source.status === "explicit" || source.status === "unreadable") return source;
  if (source.status === "conflicting") return { status: "conflicting", evidence: source.candidates.flatMap(({ evidence }) => evidence) };
  return { status: "not-found", evidence: [] };
}
