import type { PdfTextItem } from "../../lib/local-pdf";
import { layoutExclusion, visualRows, type Cell, type Row } from "./pdf-layout";
import type { PageReference, PolicyDocument, PolicyField } from "./policy-reader";

export const travelBrand = "Southern Cross Travel Insurance";
export const travelInsurer = "Southern Cross Benefits Limited";
export const travelProduct = "International Comprehensive Single Trip";
export const wordingEdition = "2025-07-12";
export const endorsementEdition = "2026-07-01";
export const travelSources = {
  wording: "https://scti.co.nz/our-policies/comprehensive/policy-wording",
  delay: "https://scti.co.nz/travelcare/delay-assist",
  advice: "https://www.safetravel.govt.nz/",
  emergency: "https://scti.co.nz/help-support/emergency-assistance",
} as const;

export const tripFields = ["destinations", "journeyStart", "journeyEnd", "insuranceStart", "insuranceEnd", "issueDate", "travellers", "standardExcess"] as const;
export const priceFields = ["basePremium", "optionalPremium", "cancellationPremium", "specifiedPremium", "medicalPremium", "gst", "totalPremium", "paidPremium", "outstanding", "quotedPremium"] as const;
export const optionFields = ["cancellation", "specifiedItems", "motorbike", "snow", "cruise", "rentalExcess", "otherExtra"] as const;
type Money = typeof priceFields[number] | "standardExcess" | "cancellationLimit";
export const reviewFields = [...tripFields, ...priceFields, ...optionFields, "cancellationLimit", "medicalReference"] as const;
export type TravelField = typeof reviewFields[number];
type Field = TravelField | "gstTreatment" | "premiumComponentsTax";
type CoverageGap = "unclassified-section" | "incomplete";
export type DelayTerm = "trigger" | "voucher" | "registration" | "flightLimit" | "travellerLimit" | "voucherCap" | "window" | "redemption" | "exclusions" | "additional";
type Evidence = readonly [PageReference, ...PageReference[]];
export type TravelReview = { value: string; evidence: readonly PageReference[]; entered?: true } |
  { status: "not-found" | "unreadable" | "conflicting" | "unsupported-section" | CoverageGap | "cleared" | "invalid"; evidence: readonly PageReference[] };

const certificate: PolicyDocument = { id: "travel-certificate", kind: "certificate" };
const invoice: PolicyDocument = { id: "travel-invoice", kind: "premium-statement" };
const endorsement: PolicyDocument = { id: "travel-delay-assist", kind: "endorsement" };
const wording: PolicyDocument = { id: "travel-wording", kind: "wording" };
type Section = "certificate" | "invoice" | "endorsement" | "wording" | "medical" | "unknown";
export type TravelCertificate = {
  identity: PageReference;
  insurer?: PageReference;
  fields: Record<Field, PolicyField<string>>;
  unsupported?: Partial<Record<Field, PageReference[]>>;
  coverageGaps?: Partial<Record<Field, CoverageGap>>;
  premiumBreakdown?: PageReference;
  delay?: { identity: PageReference; edition?: PageReference; effectiveDate?: string; underlyingPolicy?: PageReference;
    wording?: PageReference; terms: Partial<Record<DelayTerm, PageReference>> };
  wording?: PageReference;
  attachedWording?: PageReference;
};
export type TravelIdentityIssue = "unsupported" | "unsupported-multi-trip" | "unsupported-wording" | "unsupported-medical" |
  "endorsement-only" | "ambiguous" | "certificate-title" | "certificate-brand" | "certificate-product" | "certificate-trip-type" | "certificate-details";
export type TravelRead = { certificate: TravelCertificate } | { issue: TravelIdentityIssue };
type CertificateSignals = {
  certificateTitle: boolean; issuingAgent: boolean; brandHeading: boolean; internationalComprehensive: boolean;
  singleTrip: boolean; certificateDetails: boolean; conflicting: boolean;
};
export type TravelClassificationReport = {
  outcome: TravelIdentityIssue | "identified";
  signals: CertificateSignals;
  sections: readonly Section[];
  layout?: { page: number; inputTextItems: number; retainedTextItems: number; sections: Partial<Record<ReviewSection, number>>;
    excluded: Partial<Record<NonNullable<ReturnType<typeof layoutExclusion>>, number>>;
    headings: Partial<Record<Heading, number>>; before: LabelFlags; filteredLabels: LabelFlags; after: LabelFlags;
    unmatchedLabelHints: LabelFlags;
    assignment: Assignment }[];
  fields?: Partial<Record<Field, { status: string; labelDetected: boolean; expectedType: CandidateType; pages: FieldProbePage[] }>>;
  endorsement?: { page: number; effectiveDateDetected: boolean; underlyingPolicyDetected: boolean;
    termPages: Partial<Record<DelayTerm, number>>; applicability: "matched" | "unverified";
    registrationDeadline: { status: "not-found" } | { status: "explicit"; page: number } };
};
type CandidateReason = "accepted" | "no-candidate" | "outside-value-column" | "format-rejected" | "type-mismatch" | "unsupported-section" | "ambiguous-row";
type ReviewSection = Section | "policy-details" | "extras" | "premium" | "travellers" | "general";
type CandidatePosition = { relation: "inline" | "same-row" | "next-row" | "listing"; horizontal: "near" | "middle" | "far" };
type CandidateType = "text" | "date" | "amount" | "selection" | "count" | "reference";
type CandidateSample = { type: CandidateType | "unclassified"; position: CandidatePosition; status: "accepted" | "rejected"; reason: CandidateReason };
type FieldProbePage = { page: number; section: ReviewSection; labelDetected: true; labels: number; candidates: number;
  expectedType: CandidateType; reasons: Partial<Record<CandidateReason, number>>; samples: CandidateSample[] };
type ClassifyTrace = (report: TravelClassificationReport) => void;

const regionCodes = ("AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW").split(" ");
const regions = new Intl.DisplayNames("en-NZ", { type: "region" });
const destinations = new Map(regionCodes.map((code) => [regions.of(code)!.toLowerCase(), regions.of(code)!]));
for (const [name, code] of [["uk", "GB"], ["usa", "US"], ["united states of america", "US"], ["south korea", "KR"], ["vietnam", "VN"]]) {
  destinations.set(name, regions.of(code)!);
}
for (const name of ["Europe", "Asia", "Worldwide", "Worldwide excluding USA", "South Pacific", "Pacific Islands", "North America", "South America", "Africa"]) destinations.set(name.toLowerCase(), name);

const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const monthNames = "january february march april may june july august september october november december".split(" ");
function date(value: string) {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const nz = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(value);
  const named = /^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/i.exec(value);
  const month = named ? monthNames.indexOf(named[2].toLowerCase()) + 1 || months.indexOf(named[2].toLowerCase()) + 1 : 0;
  const [year, m, d] = iso ? iso.slice(1).map(Number) : nz ? [Number(nz[3]), Number(nz[2]), Number(nz[1])] :
    named ? [Number(named[3]), month, Number(named[1])] : [0, 0, 0];
  const result = new Date(Date.UTC(year, m - 1, d));
  if (year < 1900 || year > 2200 || result.getUTCMonth() !== m - 1 || result.getUTCDate() !== d) return;
  return result.toISOString().slice(0, 10);
}

function money(value: string) {
  const amount = /^(?:NZD\s*)?(?:NZ\s*)?\$?\s*(\d{1,8}|\d{1,3}(?:,\d{3}){1,2})(?:\.(\d{2}))?(?:\s+NZD)?$/i.exec(value);
  if (amount) return `${amount[1].replace(/,/g, "")}.${amount[2] ?? "00"}`;
}

export function travelValue(key: TravelField, raw: string) {
  const value = raw.trim().replace(/\s+/g, " ");
  if (!value || value.length > 180) return;
  if (key === "destinations") {
    const direct = destinations.get(value.toLowerCase());
    if (direct) return direct;
    const names = value.split(/[,;]|\s+and\s+/i).map((name) => destinations.get(name.trim().toLowerCase()));
    if (names.length <= 12 && names.every(Boolean)) return [...new Set(names)].join("; ");
  } else if (key === "travellers") {
    if (/^[1-9]\d?$/.test(value)) return value;
  } else if (key === "journeyStart" || key === "journeyEnd" || key === "insuranceStart" || key === "insuranceEnd" || key === "issueDate") {
    return date(value);
  } else if (key === "medicalReference") {
    return value === "referenced" ? value : undefined;
  } else if ((optionFields as readonly TravelField[]).includes(key)) {
    if (/^(?:yes|selected|purchased)$/i.test(value)) return "selected";
    if (/^(?:no|not selected|not purchased)$/i.test(value) || key === "specifiedItems" &&
      /^(?:none(?: added)?|no (?:additional )?(?:specified )?(?:high[- ]value )?items(?: (?:have been |were )?(?:added|specified|listed))?|you have not (?:added|specified) any (?:additional |specified )?items)\.?$/i.test(value)) return "not-selected";
  } else return money(value);
}

export const travelMoneyFields: readonly Money[] = ["standardExcess", "cancellationLimit", ...priceFields];
type Rule = readonly [Field, RegExp, string];
const tripRules: readonly Rule[] = [
  ["destinations", /^(?:(?:covered |travel )?destinations?(?:\s*\(s\))?(?: covered)?)$/i, "Destinations"],
  ["journeyStart", /^(?:journey|trip|travel) (?:start|departure)(?: date)?$|^(?:start date of journey|date you leave New Zealand|date your journey starts)$/i, "Journey start"],
  ["journeyEnd", /^(?:journey|trip|travel) (?:end|return)(?: date)?$|^(?:end date of journey|date you return to New Zealand|date your journey ends)$/i, "Journey end"],
  ["insuranceStart", /^(?:insurance|policy|cover(?:age)?) (?:start|commencement)(?: date)?$|^(?:start date of insurance|date your insurance starts)$/i, "Insurance start"],
  ["insuranceEnd", /^(?:insurance|policy|cover(?:age)?) (?:end|expiry)(?: date)?$|^(?:end date of insurance|date your insurance ends)$/i, "Insurance end"],
  ["issueDate", /^(?:policy )?(?:issue date|date issued|date of issue|issued on|purchase date|date purchased)$/i, "Issue or purchase date"],
  ["standardExcess", /^(?:standard |chosen |policy )?excess(?: amount)?$/i, "Standard excess"],
  ["travellers", /^(?:(?:number of |total )?(?:insured|covered) travellers|number of (?:insured |covered )?travellers|traveller count|travellers)$/i, "Insured travellers"],
  ["medicalReference", /^pre[- ]existing (?:medical )?conditions?(?: cover)?$/i, "Separate Medical Assessment reference"],
];
const premiumRules: readonly Rule[] = [
  ["basePremium", /^(?:base (?:policy )?premium|policy premium|basic premium|premium for (?:your |the )?base (?:policy|cover)|international comprehensive(?: single trip)? premium)$/i, "Base policy premium"],
  ["optionalPremium", /^(?:optional (?:benefits?|cover|extras?|upgrades?) (?:total )?premiums?|total optional (?:benefits?|cover|extras?) premiums?)$/i, "Optional benefits premium"],
  ["cancellationPremium", /^(?:(?:cancellation\s*(?:\/|or)\s*change|cancellation) (?:upgrade|cover)|cancell?ing or changing (?:your |the )?journey(?: cover)?)(?:(?:\s*[-–—]\s*| )(?:additional )?premium)?$|^cancellation\s*(?:\/|or)\s*change (?:additional |upgrade )?premium$/i, "Cancellation upgrade premium"],
  ["specifiedPremium", /^(?:specified(?: high[- ]value)?[- ]items? (?:additional )?premiums?|premium for specified items)$/i, "Specified items premium"],
  ["medicalPremium", /^(?:pre[- ]existing (?:medical )?conditions? (?:additional )?premiums?|additional premium for pre[- ]existing (?:medical )?conditions?)$/i, "Pre-existing condition additional premium"],
  ["gst", /^(?:GST(?: amount| \(15%\))?|includes GST)$/i, "GST"],
  ["totalPremium", /^(?:total (?:policy )?premium(?: \((?:including|incl\.?|excluding|excl\.?) GST\))?|total \((?:including|excluding) GST\))$/i, "Total premium"],
  ["paidPremium", /^(?:total (?:premium )?paid|premium paid|amount paid|payment received)(?: \((?:including|incl\.?) GST\))?$/i, "Premium paid"],
  ["outstanding", /^(?:amount (?:due|outstanding)|outstanding (?:premium|balance)|balance (?:due|outstanding))$/i, "Outstanding premium"],
  ["quotedPremium", /^(?:quoted premium|premium quoted|quote total)$/i, "Quoted premium"],
];
const optionRules: readonly Rule[] = [
  ["cancellation", /^(?:cancell?ing or changing (?:your |the )?journey(?: cover)?|cancellation(?: or journey changes)? cover|cancellation(?:\s*\/\s*change)? upgrade)$/i, "Cancellation and journey changes"],
  ["cancellationLimit", /^(?:your (?:selected|chosen) (?:cancellation(?:\s*\/\s*change)?|cancell?ing or changing your journey) cover(?: limit| amount)?|(?:cancellation(?:\s*\/\s*change)?|cancell?ing or changing your journey)\s*[-–—]\s*(?:selected|chosen) (?:cover|limit))$/i, "Selected cancellation cover limit"],
  ["cancellationLimit", /^(?:cancellation(?:\s*\/\s*change)? (?:coverage )?(?:amount|limit|sum insured)|(?:cancelling or changing your journey|cancellation cover) (?:amount|limit))$/i, "Cancellation limit"],
  ["specifiedItems", /^specified(?: high[- ]value)? items?(?: cover)?$/i, "Specified items"],
  ["motorbike", /^(?:mopeds?(?:\s+(?:and|or|&)\s+|\s*\/\s*)motorbikes?|motorbike|motorcycle)(?: cover)?$/i, "Moped and motorbike cover"],
  ["snow", /^(?:skiing(?:\s+(?:and|or|&)\s+|\s*\/\s*)snowboarding|winter sports)(?: cover)?$/i, "Skiing and snowboarding"],
  ["cruise", /^cruise(?: cover)?$/i, "Cruise cover"],
  ["rentalExcess", /^rental (?:vehicle|car) excess(?: cover)?$/i, "Rental vehicle excess cover"],
  ["otherExtra", /^other optional (?:cover|extra|extras|benefits)$/i, "Other optional cover"],
];
const brand = /\bSouthern Cross Travel Insurance\b/i;
const legal = /\bSouthern Cross Benefits (?:Limited|Ltd)\b/i;
const product = /\bInternational Comprehensive\s*(?:[-–—]\s*)?Single[- ]Trip\b/i;
const otherProduct = /\b(?:Annual Multi[- ]Trip|Domestic Travel Insurance|International Medical Only|Working Overseas|Visiting New Zealand)\b/i;
const title = /^Certificate of Insurance(?:\s*[-–—:]\s*.*)?$/i;
const delayTitle = /^(?:SCTI\s+)?(?:(?:TravelCare Delay Assist)(?:\s*[-–—]\s*)?(?:\s+Endorsement)?|Endorsement\s*[-–—:]?\s*TravelCare Delay Assist)(?:\s+NZ)?(?:\s+\d+)?$/i;
const invoiceTitle = /^(?:(?:your )?premium (?:breakdown|details|summary)|premium(?: breakdown)?\s*(?:and|&)\s*tax invoice|tax invoice|payment summary)\s*:?$/i;
const wordingTitle = /^(?:full )?policy wording$|^your travel insurance policy document$/i;
const medicalTitle = /^(?:pre[- ]existing conditions? )?medical assessment(?: (?:summary|outcome|certificate))?$/i;
const optionHeading = /^(?:your )?(?:other |selected |purchased )?(?:optional benefits|optional cover|optional extras|extras|upgrades|selected benefits)(?: and upgrades)?\s*:?$/i;
const certificateDetailsHeading = /^(?:your )?(?:policy|insurance|certificate|journey|trip|travel) (?:details|information)$/i;
const combinedProductTitle = /^International Comprehensive\s*(?:[-–—]\s*)?Single[-\s]+Trip(?: insurance)?$/i;
const standaloneProduct = /^International Comprehensive(?: (?:travel )?insurance)?$/i;
const exactBrand = /^Southern Cross Travel Insurance(?:\s*\(SCTI\))?$/i;
const healthBrand = /^Southern Cross (?:Health Insurance|Health Society)(?:\b|$)/i;
const issuingAgentLabel = /^(?:issuing|insurance issuing) agent$/i;
const policyTypeLabel = /^(?:policy|trip|journey) type$/i;
const productLabel = /^(?:insurance |policy )?product(?: name)?$|^(?:policy|cover) name$/i;
const inlineIdentity = /^(issuing agent|(?:policy|trip|journey) type|(?:insurance |policy )?product(?: name)?)\s+(.+)$/i;
const singleTrip = /^Single[-\s]+Trip$/i;
const annualTrip = /^(?:International Comprehensive\s+)?Annual Multi[-\s]+Trip$/i;
const rowText = ({ cells }: Row) => cells.map(({ text }) => text).join(" ");

type Cluster = { section: Section; rows: Row[]; page: number };
type Heading = "policy-details" | "specified-items" | "cancellation" | "optional-extras" | "medical-reference" |
  "premium" | "tax-invoice" | "contact" | "travellers" | "endorsement-continuation";
type Assignment = "page-heading" | "certificate-continuation" | "endorsement-continuation" | "unclassified";
type LabelFlags = Partial<Record<Field | RangeKey, true>>;
const generalHeading = /^(?:how to reach us|contact (?:us|details)|general (?:policy|travel|benefit) (?:information|advice)|base (?:policy|cover) benefits|automatic benefits)\b/i;
const endorsementContinuation = /^(?:definitions(?: specific to)?|how TravelCare Delay Assist works|conditions (?:of cover|and limitations)|what we won['’]t cover|what (?:is|isn['’]t) covered|registering (?:your |eligible )?flights|voucher (?:limits|redemption)|TravelCare Delay Assist(?:\s*[-–—]\s*)?\s*(?:\(?continued\)?|conditions|endorsement)?)\s*:?$/i;
const travellerHeading = /^(?:insured travellers|traveller details|covered travellers|travellers|travellers insured|your travellers)$/i;

function headingKind(text: string): Heading | undefined {
  const label = normalLabel(text.replace(/:\s*$/, ""));
  if (certificateDetailsHeading.test(label) || /^certificate continued$/i.test(label)) return "policy-details";
  if (travellerHeading.test(label)) return "travellers";
  if (/^specified (?:high[- ]value )?items$/i.test(label)) return "specified-items";
  if (/^cancell?ing or changing (?:your |the )?journey cover$/i.test(label)) return "cancellation";
  if (optionHeading.test(label)) return "optional-extras";
  if (/^pre[- ]existing (?:medical )?conditions$/i.test(label)) return "medical-reference";
  if (/^tax invoice$/i.test(label)) return "tax-invoice";
  if (invoiceTitle.test(label) || /^(?:your )?premium$/i.test(label)) return "premium";
  if (generalHeading.test(label)) return "contact";
  if (endorsementContinuation.test(label)) return "endorsement-continuation";
}

function sectionHeading(rows: readonly Row[], index: number) {
  const row = rows[index];
  const label = row.cells[0].text;
  const inline = label.indexOf(":");
  const direct = headingKind(label) ?? (inline >= 0 ? headingKind(label.slice(0, inline)) : undefined);
  if (direct) return { kind: direct, end: index, standalone: row.cells.length === 1 && (inline < 0 || !label.slice(inline + 1).trim()) };
  // Join heading fragments without crossing into a value or notes column.
  if (row.cells.length > 1) {
    let joined = row.cells[0].text;
    for (let column = 1; column < Math.min(row.cells.length, 5); column++) {
      if (row.cells[column].x - row.cells[column - 1].right > 18) break;
      joined += " " + row.cells[column].text;
      const kind = headingKind(joined);
      if (kind) return { kind, end: index, standalone: column === row.cells.length - 1 };
    }
    return;
  }
  let joined = row.cells[0].text;
  for (let end = index + 1; end <= index + 2; end++) {
    const next = rows[end];
    if (!next || next.cells.length !== 1 || Math.abs(next.cells[0].x - row.cells[0].x) > 14 ||
      rows[end - 1].y - next.y > 19 || headingKind(next.cells[0].text)) break;
    joined += " " + next.cells[0].text;
    const kind = headingKind(joined);
    if (kind) return { kind, end, standalone: true };
  }
}

function hasHeading(rows: readonly Row[], heading: RegExp) {
  return rows.some((row, index) => {
    if (heading.test(row.cells[0].text) || heading.test(rowText(row))) return true;
    if (row.cells.length !== 1) return false;
    let text = row.cells[0].text;
    for (let offset = 1; offset <= 2; offset++) {
      const next = rows[index + offset];
      if (!next || next.cells.length !== 1 || Math.abs(next.cells[0].x - row.cells[0].x) > 24 ||
        rows[index + offset - 1].y - next.y > 28) break;
      text += " " + next.cells[0].text;
      if (heading.test(text)) return true;
    }
    return false;
  });
}

function sectionAt(rows: Row[]) {
  const head = rows.slice(0, 12);
  if (hasHeading(head, medicalTitle)) return "medical";
  if (hasHeading(head, wordingTitle)) return "wording";
  if (hasHeading(head, delayTitle) && /\bendorsement\b/i.test(head.map(rowText).join(" "))) return "endorsement";
  if (hasHeading(head, title)) return "certificate";
  if (hasHeading(head, invoiceTitle)) return "invoice";
  return "unknown";
}

function identifyCertificate(rows: readonly Row[]): { signals: CertificateSignals; outcome: TravelClassificationReport["outcome"] } {
  const head = rows.slice(0, 12);
  const certificateTitle = hasHeading(head, title);
  // The identity block ends before extras, invoices and references to other documents.
  const boundary = rows.findIndex(({ cells }) => optionHeading.test(cells[0].text) || invoiceTitle.test(cells[0].text) ||
    wordingTitle.test(cells[0].text) || medicalTitle.test(cells[0].text) || delayTitle.test(cells[0].text));
  const identityRows = boundary < 0 ? rows : rows.slice(0, boundary);
  const detailStart = identityRows.findIndex(({ cells }) => certificateDetailsHeading.test(cells[0].text));
  const intro = identityRows.slice(0, detailStart < 0 ? 12 : detailStart);
  const combined = hasHeading(intro, combinedProductTitle);
  const brandHeading = hasHeading(intro, exactBrand);
  const differentBrand = hasHeading(intro, healthBrand);
  const tripLabels = new Set<Field>();
  let issuingAgent = false;
  let differentAgent = false;
  let namedProduct = false;
  let combinedField = false;
  let differentProduct = hasHeading(intro, /^(?:Domestic Travel Insurance|International Medical Only|Working Overseas|Visiting New Zealand)$/i);
  let annual = hasHeading(intro, annualTrip);
  let explicitSingle = false;
  let differentTrip = false;
  for (const [index, row] of identityRows.entries()) {
    for (const [column, cell] of row.cells.entries()) {
      let text = cell.text;
      let labelEnd = column;
      const fragment = row.cells[column + 1];
      if (fragment && fragment.x - cell.right <= 18 && /^(?:policy|trip|journey|issuing|insurance issuing|product)$/i.test(text)) {
        const joined = text + " " + fragment.text;
        const labelPart = joined.split(":")[0].trim();
        if (issuingAgentLabel.test(labelPart) || policyTypeLabel.test(labelPart) || productLabel.test(labelPart) || inlineIdentity.test(joined)) {
          text = joined;
          labelEnd++;
        }
      }
      const separator = text.indexOf(":");
      const merged = separator < 0 && inlineIdentity.exec(text);
      const label = separator >= 0 ? text.slice(0, separator).trim() : merged ? merged[1] : text;
      if (column === 0) {
        const key = tripRules.find(([, pattern]) => pattern.test(label))?.[0];
        if (key) tripLabels.add(key);
      }
      const agentField = issuingAgentLabel.test(label);
      const tripField = policyTypeLabel.test(label);
      const productField = productLabel.test(label);
      if (!(agentField || tripField || productField)) continue;
      const beside = row.cells[labelEnd + 1];
      const below = identityRows[index + 1];
      const neighbor = beside?.text.replace(/:\s*$/, "") ?? "";
      const besideIsHeading = issuingAgentLabel.test(neighbor) || policyTypeLabel.test(neighbor) ||
        productLabel.test(neighbor) || /^(?:policy|certificate) (?:no\.?|number|reference)$/i.test(neighbor);
      const stacked = below && row.y - below.y <= 28 ? below.cells.find(({ x }) => Math.abs(x - cell.x) <= 24)?.text : undefined;
      const inline = separator >= 0 ? text.slice(separator + 1).trim() : merged ? merged[2] : "";
      const candidate = inline || (beside && !besideIsHeading ? beside.text : stacked ?? "");
      if (agentField) {
        const continuation = row.cells[labelEnd + 2];
        const joined = beside && !besideIsHeading && continuation ? candidate + " " + continuation.text : candidate;
        const valid = exactBrand.test(candidate) || exactBrand.test(joined);
        issuingAgent ||= valid;
        differentAgent ||= /\binsurance\b/i.test(candidate) && !valid;
      } else if (tripField) {
        explicitSingle ||= singleTrip.test(candidate);
        annual ||= annualTrip.test(candidate);
        differentTrip ||= !singleTrip.test(candidate) && otherProduct.test(candidate) && !annualTrip.test(candidate);
      } else {
        combinedField ||= combinedProductTitle.test(candidate);
        namedProduct ||= standaloneProduct.test(candidate) || combinedField;
        annual ||= annualTrip.test(candidate);
        differentProduct ||= otherProduct.test(candidate) && !annualTrip.test(candidate);
      }
    }
  }
  const internationalComprehensive = combined || namedProduct || /\bInternational Comprehensive (?:travel )?insurance\b/i.test(intro.map(rowText).join(" "));
  const trip = combined || combinedField || explicitSingle;
  const recognizedBrand = brandHeading || issuingAgent;
  const conflicting = (differentBrand || differentAgent) && recognizedBrand || trip && (annual || differentTrip || differentProduct) && internationalComprehensive;
  const signals: CertificateSignals = {
    certificateTitle, issuingAgent, brandHeading, internationalComprehensive, singleTrip: trip,
    certificateDetails: detailStart !== -1 || tripLabels.size >= 2, conflicting,
  };
  return { signals, outcome: (
    !certificateTitle ? "certificate-title" : conflicting ? "ambiguous" : differentBrand || differentProduct || differentTrip ? "unsupported" :
    !recognizedBrand ? "certificate-brand" : annual ? "unsupported-multi-trip" :
    !internationalComprehensive ? "certificate-product" : !trip ? "certificate-trip-type" :
    !signals.certificateDetails ? "certificate-details" : "identified"
  ) satisfies TravelClassificationReport["outcome"] };
}

function evidence(document: PolicyDocument, page: number, excerpt: string): PageReference {
  return { document, page, excerpt };
}

const registrationStart = /\b(?:register(?:ing|ed)?|registration)\b/i;
const advanceDeadline = /\b(?:register(?:ing|ed)?|registration)\b(?:(?!\bbenefit (?:window|period)\b)[^.!?]){0,140}(?:(?:at least |a minimum of |no less than |no later than )24[- ]hours?|24[- ]hours? or more)\s+(?:before|prior to)\s+(?:the\s+)?scheduled departure/i;
const benefitWindow = /\bbenefit period\b[^.!?]{0,64}\b24[- ]hours?\b[^.!?]{0,56}(?:ending at|before|prior to|leading up to) (?:the )?scheduled departure\b/i;

const delayProbes: Record<DelayTerm, readonly RegExp[]> = {
  trigger: [/(?:(?:at least|minimum of) (?:2|two)[ -]hours?|(?:2|two)[ -]hours? or more)/i, /registered flight/i],
  voucher: [/(?:\$\s*50|NZD\s*50)\b(?![.,]\d)[^.?!]{0,50}\bdigital voucher\b/i,
    /(?:each|per|all) (?:registered )?eligible travellers?|eligible travellers? (?:each|will each)/i],
  registration: [/\b(?:register(?:ing)?|registration|not registered)\b[^.!?]{0,135}(?:\b24\s*[- ]\s*hours?\s+(?:before|prior to)\s+(?:the\s+)?(?:scheduled\s+)?departure|prior to the benefit period)/i],
  flightLimit: [/\b(?:up to |maximum of |maximum )?10 (?:registered )?flights\b/i, /\bregister(?:ed|ing|ation)?\b|limit/i],
  travellerLimit: [/\b(?:up to |maximum of |maximum )?8 (?:eligible |named |registered )?travellers\b/i, /\b(?:register(?:ed|ing)?|registration|limit|maximum)\b/i],
  voucherCap: [/(?:\$\s*800|NZD\s*800)\b(?![.,]\d)/i, /(?:per (?:base )?policy|for each policy)/i, /(?:voucher|limit|cap)/i],
  window: [/\bbenefit period\b[^.!?]{0,64}\b24[- ]hours?\b[^.!?]{0,56}\bscheduled departure\b/i],
  redemption: [/\bsms\b/i, /\bemail\b/i, /(?:redeem|select)\b/i, /portal/i, /voucher/i],
  exclusions: [/won['’]t cover|exclusions/i, /outside the benefit period/i, /was not registered|unregistered/i],
  additional: [/base policy/i, /(?:independently|does not (?:affect|replace|reduce))/i, /\bclaim/i],
};

function hasAdvanceDeadline(rows: readonly Row[]) {
  const isDeadline = (clause: string) => advanceDeadline.test(clause) &&
    !/\b(?:not required|not necessary|do not need|need not|no need)\b/i.test(clause);
  return rows.some((row, index) => row.cells.some((cell) => {
    if (!registrationStart.test(cell.text)) return false;
    let clause = cell.text;
    if (isDeadline(clause)) return true;
    // Continue a clause within its own column, even when the next column has another sentence.
    for (let step = 1; step <= 4; step++) {
      const next = rows[index + step];
      if (!next || rows[index + step - 1].y - next.y > 24 || clause.length > 260) break;
      const aligned = next.cells.find(({ x }) => Math.abs(x - cell.x) <= 18);
      if (!aligned) break;
      clause += " " + aligned.text;
      if (isDeadline(clause)) return true;
    }
    return false;
  }));
}

function continuesEndorsement(rows: Row[]) {
  if (rows.some(({ cells }) => documentBoundary(cells[0].text) && !delayTitle.test(cells[0].text) ||
    /^(?:your )?(?:tax invoice|certificate continued)\s*:?$/i.test(cells[0].text))) return false;
  const text = rows.map(rowText).join(" ");
  const heading = hasHeading(rows, endorsementContinuation);
  if (heading && /\bTravelCare Delay Assist\b/i.test(text)) return true;
  const terms = Object.values(delayProbes).filter((tests) => tests.every((test) => test.test(text))).length;
  const domain = /registered (?:flight|traveller)|(?:flight|traveller) registration|digital vouchers?|benefit period|scheduled departure/i.test(text);
  return terms >= 2 || heading && domain || terms >= 1 && /\bTravelCare Delay Assist\b/i.test(text);
}

function extractEndorsement(pages: Cluster[]) {
  const lead = pages[0];
  if (!lead) return;
  const text = (rows: Row[]) => rows.map(({ cells }) => cells.map(({ text }) => text).join(" ")).join(" ");
  const underlying = pages.find(({ rows }) => product.test(text(rows)));
  if (!brand.test(text(lead.rows))) return;
  const dateRows = lead.rows.slice(0, 12).flatMap((row) => {
    const match = /^effective\s*(?:date|from|on)\s*:?\s+(.+)$/i.exec(rowText(row));
    const value = match && date(match[1]);
    return value ? [value] : [];
  });
  const effectiveDate = new Set(dateRows).size === 1 ? dateRows[0] : undefined;
  const wordingPage = pages.find(({ rows }) => /\beffective (?:from\s+)?12 July 2025\b/i.test(text(rows)) && /\bwording\b|\bpolicy document\b/i.test(text(rows)));
  const terms: Partial<Record<DelayTerm, PageReference>> = {};
  for (const page of pages) {
    const content = text(page.rows);
    for (const [key, tests] of Object.entries(delayProbes) as [DelayTerm, readonly RegExp[]][]) {
      if (key !== "registration" && !terms[key] && (key === "window" ? benefitWindow.test(content) : tests.every((test) => test.test(content)))) {
        terms[key] = evidence(endorsement, page.page, "TravelCare Delay Assist · " + key);
      }
    }
    if (!terms.registration && hasAdvanceDeadline(page.rows)) {
      terms.registration = evidence(endorsement, page.page, "TravelCare Delay Assist · registration timing clause");
    }
  }
  return {
    identity: evidence(endorsement, lead.page, "TravelCare Delay Assist Endorsement"),
    edition: effectiveDate ? evidence(endorsement, lead.page, "Endorsement effective date") : undefined,
    effectiveDate,
    underlyingPolicy: underlying ? evidence(endorsement, underlying.page, "Underlying policy · International Comprehensive Single Trip") : undefined,
    wording: wordingPage ? evidence(endorsement, wordingPage.page, "International Comprehensive Single Trip wording · 12 July 2025") : undefined,
    terms,
  };
}

type RangeKey = "journeyPeriod" | "insurancePeriod";
type TableRule = readonly [Field | RangeKey, RegExp, string];
const rangeRules: readonly TableRule[] = [
  ["journeyPeriod", /^(?:journey|trip) (?:dates|period|(?:start|departure) and (?:end|return) dates?)$/i, "Journey dates"],
  ["insurancePeriod", /^(?:period of insurance|insurance (?:dates|period|start and end dates?)|policy period)$/i, "Period of insurance"],
];
const certificateRules: readonly TableRule[] = [...tripRules, ...rangeRules];
const extrasRules: readonly TableRule[] = [...certificateRules, ...optionRules];
const itemisedPremiumRules: readonly TableRule[] = [...premiumRules,
  ["basePremium", /^(?:International Comprehensive(?:\s*[-–—]\s*| )Single[- ]Trip(?: travel insurance)?|(?:your )?base (?:policy|cover)(?: \(International Comprehensive(?: Single Trip)?\))?)$/i, "Base policy premium"],
  ["basePremium", /^(?:International Comprehensive(?: travel insurance)?|(?:your )?base (?:insurance|travel insurance)(?: premium)?)$/i, "Base policy premium"],
  ["cancellationPremium", /^(?:cancellation\s*(?:\/|&|and|or)\s*(?:journey )?changes?(?: (?:cover|upgrade))?|cancell?ing or changing (?:your |the )?journey(?: cover)?) \((?:optional |additional )?(?:upgrade|cover)\)$/i, "Cancellation upgrade premium"],
  ["cancellationPremium", /^(?:cancellation\s*(?:\/|&|and|or)\s*(?:journey )?changes?(?: cover)?|cancell?ing or changing (?:your |the )?journey(?: cover)?)(?:\s*[-–—:]\s*| )(?:additional |extra |upgrade |additional cover )?(?:premium|charge)$/i, "Cancellation upgrade premium"],
];
const allTableRules: readonly TableRule[] = [...extrasRules, ...itemisedPremiumRules];
const cancellationSectionRules: readonly TableRule[] = [...extrasRules,
  ["cancellationLimit", /^(?:your selected (?:cover|limit)|selected (?:cover|coverage) (?:limit|amount)|your chosen (?:cover|limit)|your cancellation cover)$/i, "Selected cancellation cover limit"],
  ["cancellationLimit", /^(?:cover(?:age)? limit|sum insured|cover amount|your cover limit|amount of cover|maximum cover(?: limit| amount)?|your selected cover limit)$/i, "Cancellation limit"],
  ["cancellation", /^(?:cover selected|selection|your selection)$/i, "Cancellation and journey changes"],
];
const normalLabel = (text: string) => text.trim().replace(/\s+/g, " ").replace(/\(\s*s\s*\)/gi, "(s)").replace(/pre\s*[-–]\s*existing/gi, "pre-existing");
const labelRule = (rules: readonly TableRule[], text: string) => rules.find(([, pattern]) => pattern.test(normalLabel(text)));

function documentBoundary(label: string) {
  return title.test(label) || wordingTitle.test(label) || medicalTitle.test(label) || delayTitle.test(label) || healthBrand.test(label);
}

function lateContinuation(rows: readonly Row[]) {
  const found = new Set<Field | RangeKey>();
  const headings = new Set<Heading>();
  let invoiceStart = -1;
  let firstHeading = -1;
  for (const [index, row] of rows.entries()) {
    const label = row.cells[0].text;
    if (documentBoundary(label) || generalHeading.test(label)) break;
    const heading = sectionHeading(rows, index);
    const extraHeading = heading && (heading.kind === "specified-items" || heading.kind === "cancellation" ||
      heading.kind === "optional-extras" || heading.kind === "medical-reference");
    if (heading && (extraHeading || heading.standalone) && heading.kind !== "endorsement-continuation") {
      headings.add(heading.kind);
      if (firstHeading < 0) firstHeading = index;
      if ((heading.kind === "premium" || heading.kind === "tax-invoice") && invoiceStart < 0) invoiceStart = index;
    }
    if (invoiceStart < 0) continue;
    const match = tableLabel(rows, index, 0, premiumRules);
    const candidate = match?.inline || (match && row.cells[match.endColumn + 1]?.text);
    if (match && candidate && money(candidate) !== undefined) found.add(match.rule[0]);
  }
  const extras = (["specified-items", "cancellation", "optional-extras", "medical-reference"] as const).filter((kind) => headings.has(kind)).length;
  // Require independent certificate evidence when the page has no identity heading.
  const premiumEvidence = found.size >= 2 && (found.has("paidPremium") || found.has("totalPremium")) &&
    (found.has("basePremium") || found.has("gst"));
  const sectionEvidence = extras >= 2 && (headings.has("premium") || headings.has("tax-invoice"));
  return premiumEvidence || sectionEvidence ? firstHeading : -1;
}

type ValueColumn = "value" | "selection" | "selectedLimit" | "limit" | "premium" | "notes";
type Columns = Partial<Record<ValueColumn, Cell>>;
function tableColumns(row: Row, billing: boolean): Columns | undefined {
  if (!/^(?:item|benefit|description|cover|extra|field|policy details?|premium (?:component|description)|cover or option)$/i.test(row.cells[0].text)) return;
  const columns: Columns = {};
  for (const cell of row.cells.slice(1)) {
    const text = cell.text;
    if (/^(?:amount|value|details)(?: \((?:NZD|NZ\$)\))?$/i.test(text)) columns.value = cell;
    else if (/^(?:selected|selection|status)$/i.test(text)) columns.selection = cell;
    else if (/^(?:your cover|selected (?:cover|coverage)(?: (?:limit|amount))?|chosen cover(?: limit)?)$/i.test(text)) columns.selectedLimit = cell;
    else if (/^(?:cover(?:age)? limit|(?:sum )?insured amount|limit|maximum cover(?: limit| amount)?)$/i.test(text)) columns.limit = cell;
    else if (/^(?:premium|additional premium)(?: \((?:NZD|NZ\$|\$)\))?$/i.test(text) ||
      billing && /^(?:charges?|premium amount|cost)(?: \((?:NZD|NZ\$|\$)\))?$/i.test(text)) columns.premium = cell;
    else if (/^(?:notes|description|explanations?|examples?)$/i.test(text)) columns.notes = cell;
  }
  return Object.keys(columns).length ? columns : undefined;
}

function tableLabel(rows: readonly Row[], index: number, column: number, rules: readonly TableRule[]) {
  const row = rows[index];
  const cell = row.cells[column];
  const split = (text: string) => {
    const colon = text.indexOf(":");
    if (colon !== -1) return { label: text.slice(0, colon).trim(), inline: text.slice(colon + 1).trim() };
    const merged = /^(.+?)\s+((?:NZD\s+\$?|(?:NZ\s*)?\$)\s*[\d,.]+(?:\s+NZD)?)$/i.exec(text);
    return { label: merged?.[1] ?? text, inline: merged?.[2] ?? "" };
  };
  let text = cell.text;
  let endColumn = column;
  let match = split(text);
  let rule = labelRule(rules, match.label);
  while (endColumn < column + 5 && row.cells[endColumn + 1] &&
    row.cells[endColumn + 1].x - row.cells[endColumn].right <= 18) {
    const expanded = text + " " + row.cells[endColumn + 1].text;
    const nextMatch = split(expanded);
    const nextRule = labelRule(rules, nextMatch.label);
    if (rule && (!nextRule || nextMatch.label === match.label)) break;
    text = expanded;
    endColumn++;
    match = nextMatch;
    rule = nextRule;
  }
  const direct = rule && { rule, inline: match.inline, label: match.label, endColumn, wrappedTo: index };
  if (column === 0 && !match.inline && (!rule || row.cells.length === endColumn + 1)) {
    let joined = match.label;
    for (let end = index + 1; end <= index + 2; end++) {
      const next = rows[end];
      const continued = next?.cells[0];
      if (!continued || rows[end - 1].y - next.y > 24 || Math.abs(continued.x - cell.x) > 14 ||
        labelRule(allTableRules, split(continued.text).label) || headingKind(continued.text)) break;
      joined += " " + continued.text;
      const nextMatch = split(joined);
      const wrapped = labelRule(rules, nextMatch.label);
      if (wrapped) return { rule: wrapped, inline: nextMatch.inline, label: nextMatch.label, endColumn, wrappedTo: end };
      if (next.cells.length > 1) break;
    }
  }
  return direct;
}

const inlinePosition: CandidatePosition = { relation: "inline", horizontal: "near" };
function position(cell: Cell, origin: Cell, relation: CandidatePosition["relation"]): CandidatePosition {
  const distance = Math.abs(cell.x - origin.x);
  return { relation, horizontal: distance <= 60 ? "near" : distance <= 200 ? "middle" : "far" };
}

function columnCandidates(rows: readonly Row[], index: number, labelEnd: number, columns: Columns | undefined, role: ValueColumn,
  inline: string, wrappedTo: number, range: boolean, medical: boolean, useStacked: boolean, amount = false) {
  if (inline) return { values: [inline], positions: [inlinePosition], outside: false, excluded: [], ambiguous: false };
  const row = rows[index];
  const label = row.cells[labelEnd];
  const next = rows[index + 1];
  const start = columns?.[role];
  const onRow = row.cells.slice(labelEnd + 1);
  if (columns && !start) return { values: [], positions: [], outside: onRow.length > 0,
    excluded: onRow.slice(0, 2).map((cell) => position(cell, label, "same-row")), ambiguous: false };
  const anchors = Object.values(columns ?? {});
  const end = start ? Math.min(...anchors.filter((cell) => cell.x > start.x).map((cell) => cell.x)) - 12 : Infinity;
  const previous = start ? Math.max(label.right, ...anchors.filter((cell) => cell.x < start.x).map((cell) => cell.right)) : label.right;
  const inColumn = (cell: Cell) => !start || cell.x < end && (cell.x >= start.x - 20 ||
    amount && cell.x >= Math.max(start.x - 52, previous + 8) && cell.right >= start.x + 8 && Math.abs(cell.right - start.right) <= 12);
  const inlineCells = onRow.filter(inColumn);
  const usableCells = useStacked ? [] : inlineCells;
  const nextCells = next && row.y - next.y <= 24 ? next.cells : [];
  let ambiguous = false;
  const offsetCells = (labelRow: number) => {
    const below = rows[labelRow + 1];
    if (!start || !below || rows[labelRow].y - below.y > 10 ||
      below.cells.some((cell) => cell.x <= rows[labelRow].cells[0].right + 12)) return [];
    const eligible = below.cells.filter(inColumn);
    const after = rows[labelRow + 2];
    const nextLabel = after?.cells.some((cell) => cell.x < start.x - 52);
    ambiguous = eligible.length > 0 && !!after && !!nextLabel && below.y - after.y <= rows[labelRow].y - below.y;
    return eligible;
  };
  let candidates = usableCells;
  let relation: CandidatePosition["relation"] = "same-row";
  if (!candidates.length && (wrappedTo > index || useStacked)) {
    const last = rows[wrappedTo];
    candidates = useStacked ? nextCells.filter(({ x }) => Math.abs(x - label.x) <= 12) : last.cells.slice(1).filter(inColumn);
    if (!candidates.length && !useStacked) candidates = offsetCells(wrappedTo);
    relation = "next-row";
  } else if (!candidates.length) {
    candidates = offsetCells(index);
    relation = "next-row";
  }
  const excluded = useStacked ? [] : onRow.filter((cell) => !inColumn(cell)).slice(0, 2).map((cell) => position(cell, label, "same-row"));
  if (ambiguous || !candidates.length) return { values: [], positions: [], outside: excluded.length > 0, ambiguous,
    excluded: ambiguous ? candidates.slice(0, 2).map((cell) => position(cell, label, "next-row")) : excluded };
  const first = candidates[0];
  const alignedNext = usableCells.length && nextCells.find(({ x }) => Math.abs(x - first.x) <= 14);
  if (alignedNext && (range && /(?:\bto|[–—-])$/i.test(first.text) || medical && /\bmedical$/i.test(first.text))) {
    return { values: [first.text + " " + alignedNext.text], positions: [position(first, label, "next-row")], outside: false, excluded, ambiguous };
  }
  if (candidates[1] && /^(?:NZD|NZ\$|\$)$/i.test(first.text) && candidates[1].x - first.right <= 18) {
    return { values: [first.text + " " + candidates[1].text], positions: [position(first, label, relation)], outside: false, excluded, ambiguous };
  }
  if (candidates[1] && candidates[1].x - first.right <= 18) {
    const joined = first.text + " " + candidates[1].text;
    if (!date(first.text) && date(joined) || /^not$/i.test(first.text) && /^not selected$/i.test(joined)) {
      return { values: [joined], positions: [position(first, label, relation)], outside: false, excluded, ambiguous };
    }
  }
  const selected = candidates.slice(0, 2);
  return { values: selected.map(({ text }) => text), positions: selected.map((cell) => position(cell, label, relation)), outside: false, excluded, ambiguous };
}

const numberedTravellerHeading = /^(?:insured )?traveller\s+([1-9]\d?)\s*[:.]?$/i;
const travellerListFooter = /^(?:end of (?:insured )?travellers|page\s+\d+\s+(?:of|\/)\s+\d+|(?:traveller )?notes|important information)[:.]?$/i;

function numberedTravellerCards(rows: readonly Row[], start: number) {
  let count = 0;
  let end = start;
  const startX = rows[start].cells[0].x;
  while (end < rows.length && end - start < 130) {
    const row = rows[end];
    const first = row.cells[0];
    const ordinal = row.cells.length === 1 && numberedTravellerHeading.exec(first.text);
    if (!ordinal) {
      const heading = sectionHeading(rows, end);
      if (travellerListFooter.test(first.text) || heading && heading.kind !== "travellers") return { count, end };
      return { count: 0, end };
    }
    if (Number(ordinal[1]) !== count + 1 || Math.abs(first.x - startX) > 22) return { count: 0, end, ambiguous: true };
    const nameRow = rows[end + 1];
    const nameLabel = nameRow?.cells[0];
    const nameField = nameLabel && /^(?:full |traveller |insured traveller )?name\s*(?::\s*(.*))?$/i.exec(nameLabel.text);
    const namePresent = nameField && /^\p{L}[\p{L}\p{M} .'’–-]{1,85}$/u.test(nameField[1] || nameRow.cells[1]?.text || "") &&
      nameRow.cells.length === (nameField[1] ? 1 : 2) &&
      row.y - nameRow.y <= 24 && Math.abs(nameLabel.x - startX) <= 22;
    if (!namePresent) return { count: 0, end };
    count++;
    end += 2;
    const birth = rows[end]?.cells[0];
    // Advance past a labelled birth-date line without returning or storing its contents.
    if (birth && Math.abs(birth.x - startX) <= 22 && /^(?:date of birth|birth date|DOB)\s*(?::.*)?$/i.test(birth.text)) end++;
  }
  return { count: end === rows.length ? count : 0, end };
}

function travellerList(rows: readonly Row[], index: number) {
  const first = rows[index + 1];
  if (first?.cells.length === 1 && numberedTravellerHeading.test(first.cells[0].text)) return numberedTravellerCards(rows, index + 1);
  const names = /^(?:(?:traveller |insured |full |first |given |last |family )?names?|surname|name of (?:insured )?traveller)$/i;
  const age = /^(?:date of birth|dob|birth date|age(?: \(years\))?)$/i;
  let end = index + 1;
  const header = rows[end];
  const name = header?.cells.find(({ text }) => names.test(text));
  const continuation = rows[end + 1];
  const detail = header?.cells.find(({ text }) => age.test(text));
  const wrappedDetail = !detail && continuation?.cells.length === 1 && header && header.y - continuation.y <= 20 &&
    header.cells.find(({ text, x }) => Math.abs(x - continuation.cells[0].x) <= 12 && age.test(text + " " + continuation.cells[0].text));
  const detailHeader = detail || wrappedDetail;
  const nameHeaders = header?.cells.filter(({ text }) => names.test(text)) ?? [];
  const nameOnly = !detailHeader && (nameHeaders.length > 1 || nameHeaders.some(({ text }) => /\b(?:traveller|insured|full)\b/i.test(text))) &&
    header.cells.every(({ text }) => names.test(text) || /^(?:no\.?|#|traveller)$/i.test(text));
  if (name && (nameOnly || detailHeader && header.cells.every((cell) => cell === detailHeader || names.test(cell.text) || /^(?:no\.?|#|traveller)$/i.test(cell.text)))) {
    end += wrappedDetail ? 2 : 1;
  }
  const hasTable = end > index + 1;
  const hasName = (row: Row) => !!name && row.cells.some(({ x, text }) => Math.abs(x - name.x) <= 26 &&
    /^[\p{L}][\p{L}\p{M} .'’–-]{1,85}$/u.test(text) && !names.test(text));
  const inDetail = (cell: Cell) => !!detailHeader && Math.abs(cell.x - detailHeader.x) <= 26;
  const hasDetail = (row: Row) => row.cells.some((cell) => inDetail(cell) &&
    (/^age/i.test(detailHeader ? detailHeader.text : "") ? /^\d{1,3}(?: years?)?$/i.test(cell.text) : date(cell.text) !== undefined));
  const entries: { row: number; offset: boolean }[] = [];
  const ordinalOf = (text: string) => /^(?:traveller\s+)?([1-9]\d?)[.)]?(?=\s|$)/i.exec(text);
  const isName = (text: string) => /^[\p{L}][\p{L}\p{M} .'’–-]{1,85}$/u.test(text) && !names.test(text);
  const sameRow = (a: Row, b: Row) => a.cells.length === b.cells.length && a.cells.every((cell, column) =>
    Math.abs(cell.x - b.cells[column].x) <= 12 && cell.text.toLowerCase() === b.cells[column].text.toLowerCase());
  for (let scanned = 0; end < rows.length && scanned < 130; end++, scanned++) {
    const row = rows[end];
    const [first] = row.cells;
    const heading = sectionHeading(rows, end);
    if (travellerListFooter.test(first.text) ||
      heading && heading.kind !== "travellers" || documentBoundary(first.text)) {
      return { count: entries.length, end };
    }
    if (hasTable && sameRow(row, header) && (!wrappedDetail || rows[end + 1] && sameRow(rows[end + 1], continuation))) {
      if (wrappedDetail) end++;
      continue;
    }
    const ordinal = ordinalOf(first.text);
    const numbered = Number(ordinal?.[1]) === entries.length + 1 && (row.cells.slice(1).some(({ text }) => isName(text)) ||
      isName(first.text.slice(ordinal?.[0].length).trim()));
    const next = rows[end + 1];
    const after = rows[end + 2];
    const detailOnRow = hasDetail(row);
    const offset = !detailOnRow && hasTable && !!next && row.y - next.y <= 10 && next.cells.every(inDetail) && hasDetail(next);
    if (offset && after && hasName(after) && next.y - after.y <= row.y - next.y) return { count: 0, end, ambiguous: true };
    const namesInColumns = nameOnly && row.cells.length === nameHeaders.length && nameHeaders.every((column) =>
      row.cells.some(({ x, text }) => Math.abs(x - column.x) <= 26 && isName(text) && !/^(?:please|see|note|contact|each|the|your?|if|visit|terms)\b/i.test(text) &&
        (nameHeaders.length > 1 || /\p{L}\s+\p{L}/u.test(text))));
    const named = hasTable && (namesInColumns || hasName(row) && (detailOnRow || offset));
    // Compare existing in-memory rows by index. Store no identity or date in the result or diagnostic.
    const repeated = entries.some((entry) => entry.offset === offset && sameRow(rows[entry.row], row) &&
      (!offset || sameRow(rows[entry.row + 1], next)));
    if (repeated) {
      if (!ordinal && !detailOnRow && !offset) return { count: 0, end, ambiguous: true };
    } else {
      if (ordinal ? !numbered : !named) return { count: 0, end };
      if (entries.length === 99) return { count: 0, end, ambiguous: true };
      entries.push({ row: end, offset });
    }
    if (offset) end++;
  }
  return { count: end === rows.length ? entries.length : 0, end };
}

function medicalReference(value: string) {
  return /^(?:(?:please )?(?:see|refer to) (?:the |your )?(?:separate )?medical assessment(?: (?:issued|provided) separately)?|separate medical assessment(?: referenced)?|(?:your|the) medical assessment (?:was |is |has been )?(?:issued|provided|sent) (?:separately|in a separate document))\.?$/i.test(value)
    ? "referenced" : undefined;
}

function stackedNotice(rows: readonly Row[], index: number, label: Cell, key: "medicalReference" | "specifiedItems", columns: Columns | undefined) {
  const valid = (text: string) => key === "medicalReference" ? medicalReference(text) : travelValue("specifiedItems", text) === "not-selected";
  let text = "";
  let x = label.x;
  for (let offset = 1; offset <= 2; offset++) {
    const row = rows[index + offset];
    const anchor = columns?.selection ?? columns?.value;
    const notes = columns?.notes;
    if (!row || rows[index + offset - 1].y - row.y > 20) break;
    let line = row.cells[0].text;
    let cell = row.cells[0];
    if (row.cells.length > 1) {
      if (!anchor || row.cells.some((part) => part.x < anchor.x - 20 && rawLabel(part.text))) break;
      const edge = Math.min(...Object.values(columns ?? {}).filter(({ x }) => x > anchor.x).map(({ x }) => x)) - 12;
      const lane = row.cells.filter(({ x }) => x >= anchor.x - 20 && x < edge);
      if (!lane.length || lane.some((part, position) => position > 0 && part.x - lane[position - 1].right > 18)) break;
      cell = lane[0];
      line = lane.map(({ text }) => text).join(" ");
    }
    if (
      offset === 1 && (cell.x < label.x - 12 || cell.x > label.x + 310 ||
        notes && cell.x >= notes.x - 12 ||
        anchor && Math.abs(cell.x - label.x) > 24 && Math.abs(cell.x - anchor.x) > 20) ||
      offset === 2 && Math.abs(cell.x - x) > 12) break;
    const after = rows[index + offset + 1];
    if (offset === 1 && Math.abs(cell.x - label.x) > 24 && after && Math.abs(after.cells[0].x - label.x) <= 15 &&
      row.y - after.y <= rows[index].y - row.y && rawLabel(after.cells[0].text) === key) {
      return { ambiguous: true as const };
    }
    x = cell.x;
    text = text ? text + " " + line : line;
    if (valid(text)) return { text, position: position(cell, label, "next-row"), ambiguous: false as const };
  }
}

function expectedType(field: Field): CandidateType {
  if (field === "issueDate" || /(?:Start|End)$/.test(field)) return "date";
  if (travelMoneyFields.some((key) => key === field)) return "amount";
  if (optionFields.some((key) => key === field)) return "selection";
  if (field === "travellers") return "count";
  return field === "medicalReference" ? "reference" : "text";
}

type CandidateSet = ReturnType<typeof columnCandidates>;
function candidateSamples(field: Field, set: CandidateSet, accepted: readonly boolean[]): CandidateSample[] {
  const expected = expectedType(field);
  return [
    ...set.positions.map((position, index): CandidateSample => {
      const valid = accepted[index];
      const raw = set.values[index];
      const type = valid ? expected : money(raw) ? "amount" : date(raw) ? "date" : /^(?:yes|no|(?:not )?selected)$/i.test(raw) ? "selection" : "text";
      return { type, position, status: valid ? "accepted" : "rejected",
        reason: valid ? "accepted" : type !== "text" && type !== expected ? "type-mismatch" : "format-rejected" };
    }),
    ...set.excluded.map((position): CandidateSample => ({
      type: "unclassified", position, status: "rejected", reason: set.ambiguous ? "ambiguous-row" : "outside-value-column",
    })),
  ];
}

function rawLabel(text: string) {
  const label = text.trim().split(":")[0];
  return labelRule(allTableRules, label)?.[0] ??
    (travellerHeading.test(label) ? "travellers" : undefined);
}

export function readTravelCertificate(textPages: readonly (readonly PdfTextItem[])[], trace?: ClassifyTrace): TravelRead {
  const visual = process.env.NODE_ENV === "development" && trace
    ? textPages.map(() => ({
      counts: [] as number[], scopes: [] as ReviewSection[], assignment: "unclassified" as Assignment,
      excluded: {} as NonNullable<TravelClassificationReport["layout"]>[number]["excluded"],
      before: {} as LabelFlags, filteredLabels: {} as LabelFlags, after: {} as LabelFlags,
      labelHintRows: [] as { row: number; field: Field }[],
      headings: {} as NonNullable<TravelClassificationReport["layout"]>[number]["headings"],
    })) : undefined;
  const sections = textPages.map((items, index) => {
    const raw = visual?.[index];
    const rows = visualRows(items, raw ? (count) => raw.counts.push(count) : undefined);
    const section = sectionAt(rows);
    if (process.env.NODE_ENV === "development" && raw) {
      raw.scopes = rows.map(() => section);
      if (section !== "unknown") raw.assignment = "page-heading";
      for (const item of items) {
        const exclusion = layoutExclusion(item);
        if (exclusion) raw.excluded[exclusion] = (raw.excluded[exclusion] ?? 0) + 1;
        const field = rawLabel(item.str);
        if (field) {
          raw.before[field] = true;
          if (exclusion) raw.filteredLabels[field] = true;
        }
      }
      for (const [rowIndex, row] of rows.entries()) {
        const heading = sectionHeading(rows, rowIndex)?.kind;
        if (heading) raw.headings[heading] = (raw.headings[heading] ?? 0) + 1;
        let matchedFirstColumn = false;
        for (const [column] of row.cells.entries()) {
          const match = tableLabel(rows, rowIndex, column, allTableRules);
          if (column === 0) matchedFirstColumn = !!match;
          const field = match?.rule[0] ??
            (heading === "travellers" ? "travellers" : undefined);
          if (field) raw.after[field] = true;
        }
        const label = row.cells[0].text;
        if (label.length <= 110 && !matchedFirstColumn) {
          if (/\b(?:base policy|base cover|base insurance|International Comprehensive)\b/i.test(label)) raw.labelHintRows.push({ row: rowIndex, field: "basePremium" });
          if (/\bcancell?(?:ation|ing)\b/i.test(label) && /\b(?:charge|premium|upgrade)\b/i.test(label)) raw.labelHintRows.push({ row: rowIndex, field: "cancellationPremium" });
          if (/\bcancell?(?:ation|ing)\b/i.test(label) && /\b(?:limit|sum insured|amount of cover)\b/i.test(label)) raw.labelHintRows.push({ row: rowIndex, field: "cancellationLimit" });
        }
      }
    }
    return { rows, page: index + 1, section } satisfies Cluster;
  });
  const first = sections[0];
  const { outcome, signals } = identifyCertificate(first?.rows ?? []);
  const probes = new Map<Field, Map<string, FieldProbePage>>();
  let currentSection: ReviewSection = "unknown";
  const coverageGaps: NonNullable<TravelCertificate["coverageGaps"]> = {};
  function report(result: TravelClassificationReport["outcome"], facts?: TravelCertificate["fields"], delay?: TravelCertificate["delay"]) {
    if (process.env.NODE_ENV === "development" && trace) {
      const fields = facts && Object.fromEntries(Object.entries(facts).map(([key, value]) => {
        const pages = [...(probes.get(key as Field)?.values() ?? [])];
        const status = value.status === "not-found" && pages.some((page) => page.reasons["unsupported-section"])
          ? "unsupported-section" : value.status === "not-found" ? coverageGaps[key as Field] ?? value.status : value.status;
        return [key, { status, labelDetected: pages.length > 0, expectedType: expectedType(key as Field), pages }];
      }));
      const issue = facts?.issueDate;
      const deadline = delay?.terms.registration;
      const endorsement = delay && {
        page: delay.identity.page, effectiveDateDetected: !!delay.effectiveDate, underlyingPolicyDetected: !!delay.underlyingPolicy,
        termPages: Object.fromEntries(Object.entries(delay.terms).map(([term, ref]) => [term, ref.page])),
        applicability: delayApplies(delay, issue?.status === "explicit" ? issue.value : undefined) ? "matched" as const : "unverified" as const,
        registrationDeadline: deadline ? { status: "explicit" as const, page: deadline.page } : { status: "not-found" as const },
      };
      const layout = visual?.map(({ counts, scopes, excluded, headings, before, filteredLabels, after, labelHintRows, assignment }, index) => {
        const totals: Partial<Record<ReviewSection, number>> = {};
        const unmatchedLabelHints: LabelFlags = {};
        let retainedTextItems = 0;
        counts.forEach((count, row) => {
          const section = scopes[row];
          totals[section] = (totals[section] ?? 0) + count;
          retainedTextItems += count;
        });
        for (const { row, field } of labelHintRows) {
          if (scopes[row] === (field === "cancellationLimit" ? "extras" : "premium")) unmatchedLabelHints[field] = true;
        }
        return { page: index + 1, inputTextItems: textPages[index].length, retainedTextItems, sections: totals,
          excluded, headings, before, filteredLabels, after, unmatchedLabelHints, assignment };
      });
      trace({ outcome: result, signals, sections: sections.map(({ section }) => section), fields, endorsement, layout });
    }
  }
  if (!first || first.section !== "certificate") {
    const issue = first?.section === "medical" ? "unsupported-medical" : first?.section === "wording" ? "unsupported-wording" :
      first?.section === "endorsement" ? "endorsement-only" : "certificate-title";
    report(issue);
    return { issue };
  }
  if (outcome !== "identified") {
    report(outcome);
    return { issue: outcome };
  }
  const allFields: readonly Field[] = [...reviewFields, "gstTreatment", "premiumComponentsTax"];
  const observations = new Map<Field, Map<string, PageReference[]>>();
  const labels = new Map<Field, PageReference[]>();
  const unsupported: NonNullable<TravelCertificate["unsupported"]> = {};
  const parsedDocuments = new Set<PolicyDocument>([certificate]);
  let insurer: PageReference | undefined;
  let wordingMatch: PageReference | undefined;
  let attachedWording: PageReference | undefined;
  let premiumBreakdown: PageReference | undefined;

  function probe(key: Field, reference: PageReference, reason: CandidateReason, candidates: number, samples: CandidateSample[] = []) {
    if (process.env.NODE_ENV === "development" && trace) {
      const field = probes.get(key) ?? new Map<string, FieldProbePage>();
      const scopeKey = reference.page + ":" + currentSection;
      const page = field.get(scopeKey) ?? { page: reference.page, section: currentSection, labelDetected: true, labels: 0,
        candidates: 0, expectedType: expectedType(key), reasons: {}, samples: [] };
      page.labels++;
      page.candidates += candidates;
      page.reasons[reason] = (page.reasons[reason] ?? 0) + 1;
      page.samples.push(...samples.slice(0, Math.max(0, 8 - page.samples.length)));
      field.set(scopeKey, page);
      probes.set(key, field);
    }
  }

  function record(key: Field, value: string | undefined, reference: PageReference, reason: CandidateReason = value === undefined ? "no-candidate" : "accepted",
    candidates = value === undefined ? 0 : 1, samples?: CandidateSample[]) {
    if (process.env.NODE_ENV === "development") probe(key, reference, reason, candidates, samples);
    const seen = labels.get(key) ?? [];
    if (seen.length < 12 && !seen.some((item) => item.page === reference.page && item.document === reference.document)) seen.push(reference);
    labels.set(key, seen);
    if (value === undefined) return;
    const values = observations.get(key) ?? new Map<string, PageReference[]>();
    const refs = values.get(value) ?? [];
    if (refs.length < 12 && !refs.some((item) => item.page === reference.page && item.document === reference.document)) refs.push(reference);
    if (values.size < 12 || values.has(value)) values.set(value, refs);
    observations.set(key, values);
  }

  let insideCertificate = true;
  let options = false;
  let billing = false;
  let itemisedPremium = false;
  let generalSection = false;
  let skippedCertificate = false;
  const filtered = new Set<Field | RangeKey>();
  const delayPages: Cluster[] = [];
  let inEndorsement = false;
  for (const page of sections) {
    if (page.section === "endorsement") {
      insideCertificate = false;
      inEndorsement = true;
      delayPages.push(page);
      continue;
    }
    if (page.section === "wording" || page.section === "medical") {
      if (page.section === "wording") {
        const cover = page.rows.slice(0, 12).map(({ cells }) => cells.map(({ text }) => text).join(" ")).join(" ");
        if (brand.test(cover) && product.test(cover) && /effective (?:from )?12 July 2025\b/i.test(cover)) {
          attachedWording ??= evidence(wording, page.page, "International Comprehensive Single Trip wording · 12 July 2025");
        }
      }
      insideCertificate = false;
      inEndorsement = false;
      continue;
    }
    const pageProbe = visual?.[page.page - 1];
    if (inEndorsement && page.section === "unknown" && continuesEndorsement(page.rows)) {
      delayPages.push(page);
      if (pageProbe) {
        pageProbe.scopes.fill("endorsement");
        pageProbe.assignment = "endorsement-continuation";
      }
      continue;
    }
    inEndorsement = false;
    if (page.section === "certificate" && page.page !== first.page && (!insideCertificate || page.rows.slice(0, 14).some(({ cells }) =>
      cells.some(({ text }) => otherProduct.test(text))))) {
      report("ambiguous");
      return { issue: "ambiguous" };
    }
    if (!insideCertificate) continue;
    const fragment = page.rows.slice(0, 12).map(({ cells }) => cells[0].text).join(" ");
    let startRow = 0;
    if (page.section === "unknown" && !hasHeading(page.rows.slice(0, 12), optionHeading) &&
      !/^.{0,240}\b(?:certificate continued|traveller details|insured travellers|premium breakdown|tax invoice|optional benefits|selected benefits)\b/i.test(fragment)) {
      startRow = lateContinuation(page.rows);
      if (startRow < 0) {
        skippedCertificate ||= page.rows.length > 0;
        insideCertificate = false;
        continue;
      }
    }
    if (pageProbe && page.section === "unknown") pageProbe.assignment = "certificate-continuation";
    if (page.page !== first.page) generalSection = false;
    for (const item of textPages[page.page - 1]) {
      if (!item.str.trim() || !layoutExclusion(item)) continue;
      const key = rawLabel(item.str);
      if (key) filtered.add(key);
    }
    let columns: Columns | undefined;
    let skipTravellerRowsUntil = 0;
    let wrappedAt = -1;
    let skipHeadingUntil = -1;
    let cancellationSection = false;
    for (const [index, row] of page.rows.entries()) {
      if (index < startRow || index <= skipHeadingUntil) continue;
      if (index < skipTravellerRowsUntil) continue;
      const scopes = pageProbe?.scopes;
      const mark = (section: ReviewSection) => {
        currentSection = section;
        if (scopes) scopes[index] = section;
      };
      mark(generalSection ? "general" : billing ? "premium" : options ? "extras" : "policy-details");
      const line = rowText(row);
      const labelText = row.cells[0].text;
      const heading = sectionHeading(page.rows, index);
      const columnsBeforeHeading = columns;
      if (medicalTitle.test(labelText) || wordingTitle.test(labelText)) {
        scopes?.fill(medicalTitle.test(labelText) ? "medical" : "wording", index);
        insideCertificate = false;
        break;
      }
      if (!insurer && legal.test(line) && !/\bendorsement\b/i.test(line) && /(?:underwritten|insured by|\binsurer\b)/i.test(line)) {
        insurer = evidence(certificate, page.page, travelInsurer);
      }
      if (/^(?:applicable )?(?:policy wording|policy document)(?: edition| effective date)?\s*:/i.test(labelText) &&
        /\b12 July 2025\b/i.test(line)) wordingMatch = evidence(certificate, page.page, "Policy wording effective 12 July 2025");
      if (!generalSection && heading?.standalone && (heading.kind === "premium" || heading.kind === "tax-invoice")) {
        mark("premium");
        scopes?.fill("premium", index, heading.end + 1);
        skipHeadingUntil = heading.end;
        billing = true; options = false; generalSection = false; columns = undefined;
        itemisedPremium = heading.kind === "premium";
        cancellationSection = false;
        if (heading.kind === "premium") premiumBreakdown ??= evidence(invoice, page.page, "Premium breakdown");
        continue;
      }
      if (!billing && !generalSection && heading && (heading.kind === "optional-extras" || heading.kind === "specified-items" ||
        heading.kind === "cancellation" || heading.kind === "medical-reference")) {
        mark("extras");
        scopes?.fill("extras", index, heading.end + 1);
        options = true; generalSection = false;
        cancellationSection = heading.kind === "cancellation";
        if (heading.standalone) columns = undefined;
        if (heading.kind === "optional-extras" && heading.standalone) {
          skipHeadingUntil = heading.end;
          continue;
        }
      }
      if (heading?.standalone && heading.kind === "policy-details") {
        mark("policy-details");
        scopes?.fill("policy-details", index, heading.end + 1);
        skipHeadingUntil = heading.end;
        billing = false; options = false; generalSection = false; columns = undefined;
        itemisedPremium = false;
        cancellationSection = false;
        continue;
      }
      if (heading?.kind === "contact") {
        mark("general");
        scopes?.fill("general", index, heading.end + 1);
        skipHeadingUntil = heading.end;
        generalSection = true; columns = undefined;
        cancellationSection = false;
        continue;
      }
      const header = tableColumns(row, billing && !generalSection);
      if (header) {
        columns = header;
        continue;
      }
      if (billing && /^premium components (?:exclude|include) GST\.?$/i.test(labelText)) {
        record("premiumComponentsTax", /exclude/i.test(labelText) ? "excluded" : "included", evidence(invoice, page.page, "GST treatment of premium components"));
      }
      if (!billing && !generalSection && heading?.kind === "travellers" && heading.standalone) {
        const names = travellerList(page.rows, heading.end);
        mark("travellers");
        scopes?.fill("travellers", index, names.end);
        record("travellers", names.count ? String(names.count) : undefined, evidence(certificate, page.page, "Insured traveller listing"),
          names.count ? "accepted" : names.ambiguous ? "ambiguous-row" : "no-candidate", names.count ? 1 : 0, names.count && process.env.NODE_ENV === "development" ?
            [{ type: "count", position: { relation: "listing", horizontal: "near" }, status: "accepted", reason: "accepted" }] : undefined);
        skipTravellerRowsUntil = names.end;
        continue;
      }
      const scope = generalSection ? [] : billing
        ? itemisedPremium && (columns?.premium || columns?.value) ? itemisedPremiumRules : premiumRules
        : cancellationSection ? cancellationSectionRules : options ? extrasRules : certificateRules;
      const headingRow = !columns && row.cells.length > 1 && row.cells.every(({ text }) => labelRule(scope, text.replace(/:$/, "")));
      for (const [column, cell] of row.cells.entries()) {
        if ((column === 0 && index <= wrappedAt) || cell.text.length > 220 ||
          cell.x >= Math.min(...Object.values(columns ?? {}).map(({ x }) => x - 20))) continue;
        const match = tableLabel(page.rows, index, column, scope);
        if (!match) {
          if (column !== 0) continue;
          const outside = tableLabel(page.rows, index, column, allTableRules);
          if (!outside) continue;
          const [key, , caption] = outside.rule;
          if (key === "journeyPeriod" || key === "insurancePeriod") continue;
          if (!billing && (key === "basePremium" || key === "cancellationPremium")) continue;
          const ref = evidence(certificate, page.page, caption);
          const entries = unsupported[key] ??= [];
          if (!entries.some(({ page }) => page === ref.page)) entries.push(ref);
          if (process.env.NODE_ENV === "development") probe(key, ref, "unsupported-section", 0);
          continue;
        }
        const { rule: [key, , caption], inline, label, endColumn, wrappedTo } = match;
        if (wrappedTo > index) wrappedAt = wrappedTo;
        const ref = evidence(billing ? invoice : certificate, page.page, caption);
        parsedDocuments.add(ref.document);
        const range = key === "journeyPeriod" || key === "insurancePeriod";
        const isOption = optionFields.some((field) => field === key);
        const role = (isOption || key === "medicalReference") && columns?.selection !== undefined ? "selection" :
          key === "cancellationLimit" && columns?.selectedLimit !== undefined ? "selectedLimit" :
          key === "cancellationLimit" && columns?.limit !== undefined ? "limit" :
          (billing || key === "cancellationPremium") && columns?.premium !== undefined ? "premium" : "value";
        const candidate = columnCandidates(page.rows, index, endColumn, columns, role, inline, wrappedTo, range, key === "medicalReference",
          headingRow, travelMoneyFields.some((field) => field === key));
        if (!candidate.values.length && !candidate.ambiguous && !candidate.outside && heading?.standalone &&
          (key === "medicalReference" || key === "specifiedItems")) {
          const notice = stackedNotice(page.rows, wrappedTo, cell, key, columnsBeforeHeading);
          if (notice?.ambiguous) candidate.ambiguous = true;
          else if (notice) {
            candidate.values.push(notice.text);
            candidate.positions.push(notice.position);
          }
        }
        const rejected = candidate.ambiguous ? "ambiguous-row" : candidate.outside ? "outside-value-column" :
          candidate.values.length ? "format-rejected" : "no-candidate";
        if (range) {
          const insurance = key === "insurancePeriod";
          const pair = /^(?:from\s+)?(.+?)\s*(?:\bto\b|(?<=\s)-(?=\s)|[–—])\s*(.+)$/i.exec(candidate.values[0] ?? "");
          const start = pair ? date(pair[1].trim()) : undefined;
          const end = pair ? date(pair[2].trim()) : undefined;
          for (const [field, value] of [[insurance ? "insuranceStart" : "journeyStart", start], [insurance ? "insuranceEnd" : "journeyEnd", end]] as const) {
            record(field, value, ref, value ? "accepted" : rejected, candidate.values.length,
              process.env.NODE_ENV === "development" ? candidateSamples(field, candidate, [!!value]) : undefined);
          }
          continue;
        }
        if (key === "gstTreatment" || key === "premiumComponentsTax") continue;
        const recognised = candidate.values.map((raw) => key === "medicalReference" ? medicalReference(raw) : travelValue(key, raw));
        const values = new Set(recognised[0] === undefined ? [] : recognised.filter((value) => value !== undefined));
        const samples = process.env.NODE_ENV === "development"
          ? candidateSamples(key, candidate, recognised.map((value) => value !== undefined && values.has(value))) : undefined;
        if (!values.size) record(key, undefined, ref, rejected, candidate.values.length, samples);
        else {
          let first = true;
          for (const value of values) {
            record(key, value, ref, "accepted", first ? candidate.values.length : 0, first ? samples : undefined);
            first = false;
          }
        }
        if (key === "cancellationLimit" && !billing && (role === "selectedLimit" || caption === "Selected cancellation cover limit") &&
          values.size === 1 && Number([...values][0]) > 0) record("cancellation", "selected", ref);
        if (key === "cancellation" && options && columns) {
          const limitRole = columns.selectedLimit ? "selectedLimit" : "limit";
          if (columns[limitRole]) {
            const values = columnCandidates(page.rows, index, endColumn, columns, limitRole, "", wrappedTo, false, false, false, true);
            const recognised = values.values.map((raw) => travelValue("cancellationLimit", raw));
            const parsed = recognised[0] === undefined ? [] : recognised.filter((value) => value !== undefined);
            const sideRef = evidence(certificate, page.page, columns.selectedLimit ? "Selected cancellation cover limit" : "Cancellation limit");
            const samples = process.env.NODE_ENV === "development"
              ? candidateSamples("cancellationLimit", values, recognised.map((value) => value !== undefined && parsed.includes(value))) : undefined;
            if (!parsed.length) record("cancellationLimit", undefined, sideRef, values.ambiguous ? "ambiguous-row" : values.outside ?
              "outside-value-column" : values.values.length ? "format-rejected" : "no-candidate", values.values.length, samples);
            else for (const [index, value] of [...new Set(parsed)].entries()) record("cancellationLimit", value, sideRef, "accepted",
              index === 0 ? values.values.length : 0, index === 0 ? samples : undefined);
            if (limitRole === "selectedLimit" && new Set(parsed).size === 1 && Number(parsed[0]) > 0) record("cancellation", "selected", sideRef);
          }
        }
        if ((key === "totalPremium" || key === "paidPremium") && /(?:including|incl\.?|excluding|excl\.?) GST/i.test(label)) {
          record("gstTreatment", /excl/i.test(label) ? "excluded" : "included", ref);
        }
      }
    }
  }
  const fields = Object.fromEntries(allFields.map((key): [Field, PolicyField<string>] => {
    const found = observations.get(key);
    const candidates = found ? [...found].map(([value, refs]) => ({ value, evidence: [refs[0], ...refs.slice(1)] as Evidence })) : [];
    const refs = labels.get(key);
    if (candidates.length > 1) return [key, { status: "conflicting", candidates: [candidates[0], candidates[1], ...candidates.slice(2)] }];
    if (candidates.length === 1) return [key, { status: "explicit", ...candidates[0], userReview: "pending" }];
    if (refs?.length) return [key, { status: "unreadable", evidence: [refs[0], ...refs.slice(1)] }];
    return [key, { status: "not-found", searched: [...parsedDocuments] }];
  })) as TravelCertificate["fields"];
  for (const key of allFields) {
    if (fields[key].status !== "not-found" || unsupported[key]?.length) continue;
    if (filtered.has(key) || filtered.has("journeyPeriod") && (key === "journeyStart" || key === "journeyEnd") ||
      filtered.has("insurancePeriod") && (key === "insuranceStart" || key === "insuranceEnd")) coverageGaps[key] = "incomplete";
    else if (skippedCertificate) coverageGaps[key] = "unclassified-section";
  }
  const delay = extractEndorsement(delayPages);
  report("identified", fields, delay);
  return { certificate: { identity: evidence(certificate, first.page, travelBrand + " · " + travelProduct), insurer, fields,
    unsupported, coverageGaps, premiumBreakdown, delay, wording: wordingMatch, attachedWording } };
}

export function resolveTravelField(key: TravelField, source: PolicyField<string>, draft?: string, unsupported?: readonly PageReference[],
  gap?: CoverageGap): TravelReview {
  if (draft !== undefined) {
    if (!draft.trim()) return { status: "cleared", evidence: [] };
    const editorValue = draft === "not-selected" && optionFields.some((field) => field === key) ? "not selected" : draft;
    const manualInput = travelMoneyFields.some((field) => field === key)
      ? editorValue.replace(/\.\d(?=\s*(?:NZD)?\s*$)/i, (fraction) => fraction + "0") : editorValue;
    const value = travelValue(key, manualInput);
    if (value === undefined) return { status: "invalid", evidence: [] };
    return { value, entered: true, evidence: [] };
  }
  if (source.status === "explicit") return source;
  if (source.status === "conflicting") return { status: "conflicting", evidence: source.candidates.flatMap(({ evidence }) => evidence) };
  if (source.status === "unreadable") return source;
  if (unsupported?.length) return { status: "unsupported-section", evidence: unsupported };
  return { status: gap ?? "not-found", evidence: [] };
}

export function checkTravelPremium(get: (field: Money) => string | undefined, totalTax?: string, componentsTax?: string,
  breakdown?: { hasSource: boolean; hasEnteredComponents?: boolean; unresolved: boolean }) {
  const base = get("basePremium");
  const values = [base, get("optionalPremium") ?? get("cancellationPremium"), get("specifiedPremium"), get("medicalPremium")];
  const total = get("totalPremium") ?? get("paidPremium");
  const gst = get("gst");
  if (!total || !base || breakdown?.unresolved || (gst !== "0.00" && (!totalTax || !componentsTax)) ||
    (!breakdown?.hasSource && !breakdown?.hasEnteredComponents && values.some((value) => value === undefined)) ||
    (totalTax !== componentsTax && gst === undefined)) return "unverified";
  const cents = (decimal: string) => Number(decimal.replace(".", ""));
  const sum = values.reduce<number>((running, value) => running + (value === undefined ? 0 : cents(value)), 0);
  const expected = gst && totalTax !== componentsTax ? sum + (totalTax === "included" ? cents(gst) : -cents(gst)) : sum;
  return expected === cents(total) ? "matches" : "mismatch";
}

export function travelDelayStatus(policy: TravelCertificate, issueDate: string | undefined) {
  if (!policy.delay) return "missing";
  return delayApplies(policy.delay, issueDate) ? "matched" : "unverified";
}

function delayApplies(delay: NonNullable<TravelCertificate["delay"]>, issueDate: string | undefined) {
  return delay.effectiveDate === endorsementEdition && delay.underlyingPolicy && delay.wording && issueDate && issueDate >= endorsementEdition;
}
