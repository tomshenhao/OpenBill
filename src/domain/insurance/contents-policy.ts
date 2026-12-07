import { z } from "zod";
import { parseNzdCents } from "../nzd.ts";
import { layoutExclusion, visualRows, type Cell, type LayoutTextItem, type Row } from "./pdf-layout.ts";
import type { PageReference, PolicyDocument, PolicyField } from "./policy-reader.ts";
import type { ContentsClassificationGate, ContentsClassificationTrace } from "./contents-classification-trace.ts";

export const contentsWordingUrl = "https://www.ami.co.nz/policy-documents";
export const contentsSumInsuredUrl = "https://www.ami.co.nz/contents-insurance/sum-insured";
export const contentsDocumentKinds = ["currency-certificate", "renewal-schedule"] as const;
export type ContentsDocumentKind = (typeof contentsDocumentKinds)[number];
type Section = "opening" | "policy" | "premium" | "cover" | "property" | "benefits" | "excesses" | "wording" | "notes";

const dateSchema = z.iso.date();
const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
function date(text: string) {
  if (dateSchema.safeParse(text).success) return text;
  const numeric = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(text);
  const written = /^(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec) (\d{4})$/i.exec(text);
  if (!numeric && !written) return;
  const day = (numeric ?? written)![1].padStart(2, "0");
  const month = numeric ? numeric[2].padStart(2, "0") : String(months.indexOf(written![2].slice(0, 3).toLowerCase()) + 1).padStart(2, "0");
  const value = `${(numeric ?? written)![3]}-${month}-${day}`;
  if (dateSchema.safeParse(value).success) return value;
}

const policyClock = "(?:midnight|(?:0?[1-9]|1[0-2])(?:[:.][0-5]\\d(?::[0-5]\\d)?)?\\s*[ap]\\s*\\.?\\s*m\\s*\\.?|(?:[01]?\\d|2[0-3])[:.][0-5]\\d(?::[0-5]\\d)?|24:00(?::00)?)";
const clockBeforeDate = new RegExp(`^${policyClock}(?:\\s+(?:on\\s+)?|\\s*,\\s*)(.+)$`, "i");
const clockAfterDate = new RegExp(`^(.+?)(?:\\s+(?:at\\s+)?|\\s*,\\s*|(?<=\\d{4}-\\d{2}-\\d{2})T)${policyClock}$`, "i");

function policyDate(text: string) {
  text = text.replace(/\s*([/:.])\s*(?=\d)/g, "$1").replace(/(\d)\s*-\s*(?=\d)/g, "$1-");
  const calendar = date(text);
  if (calendar) return calendar;
  const match = clockBeforeDate.exec(text) ?? clockAfterDate.exec(text);
  // The review uses the calendar date printed on the policy, without a timezone conversion.
  if (match) return date(match[1].trim());
}

function money(text: string) {
  const cents = parseNzdCents(text.replace(/^\$\s*/, "").replace(/^NZD\s*\$\s*/i, ""));
  if (cents !== null) return (cents / 100).toFixed(2);
}

export const contentsChoices = {
  coverLevel: ["plus", "standard", "premier"],
  frequency: ["weekly", "fortnightly", "monthly", "quarterly", "halfYearly", "annually", "oneOff"],
  occupancy: ["owner", "rented", "holiday", "unoccupied", "shared"],
  propertyType: ["house", "townhouse", "terrace", "duplex", "townhouseGroup", "apartment", "unit"],
  security: ["yes", "no", "monitored", "unmonitored"],
  awayContents: ["yes", "no", "listed"],
  lifestyle: ["yes", "no", "unknown"],
  aids: ["yes", "no", "unknown"],
} as const;
const yesNo = (text: string) => /^(?:yes|selected|included)$/i.test(text) ? "yes" :
  /^(?:no|not selected|not included)$/i.test(text) ? "no" : undefined;
const selection = (text: string) => /^unknown$/i.test(text) ? "unknown" : yesNo(text);
const presence = (text: string) => text && !/^(?:[-–—]+|n\/?a|none|not (?:stated|provided|listed)|unknown)$/i.test(text)
  ? "stated" : undefined;
const storeys = (text: string) => /^([1-9]|1\d|20)(?: storeys?)?$/i.exec(text)?.[1];
const cover = (text: string) => /^(?:contents )?(plus|standard|premier)(?: contents)?(?: insurance)?$/i.exec(text)?.[1].toLowerCase();
const wording = (text: string) => /^(AMI\d{3,5}\/\d{1,3})(?:\s+(\d{2}\/\d{2}))?$/i.exec(text)?.[0].toUpperCase();
const payWords: Readonly<Record<string, (typeof contentsChoices.frequency)[number]>> = {
  weekly: "weekly", fortnightly: "fortnightly", monthly: "monthly", quarterly: "quarterly",
  "half-yearly": "halfYearly", "six-monthly": "halfYearly", "twice a year": "halfYearly",
  annual: "annually", annually: "annually", yearly: "annually", "one-off": "oneOff", "in full": "oneOff",
};
const frequency = (text: string) => Object.hasOwn(payWords, text.toLowerCase()) ? payWords[text.toLowerCase()] : undefined;
function instalments(text: string) {
  const parts = text.split(/\s*(?:,|\/|\bor\b|\band\b)\s*/i);
  const values = parts.map(frequency);
  if (values.every((value) => value !== undefined)) return [...new Set(values)].join(",");
}
function matchChoice(text: string, values: readonly (readonly [RegExp, string])[]) {
  return values.find(([pattern]) => pattern.test(text))?.[1];
}

const fieldLabel = (label: RegExp) => new RegExp(`^(?:${label.source})(?:\\s*[:–—]\\s*(.*))?$`, "i");
const rule = (label: RegExp, section: readonly Section[], parse: (text: string) => string | undefined, evidence: string) =>
  ({ label: fieldLabel(label), section, parse, evidence });
const dates = ["opening", "policy"] as const;
const identity = ["opening", "policy", "cover"] as const;
const charges = ["opening", "premium"] as const;
const excesses = ["opening", "cover", "excesses"] as const;
const property = ["opening", "policy", "property"] as const;
const benefits = ["opening", "cover", "benefits"] as const;
const startLabel = /(?:(?:policy|insurance|cover|coverage) (?:effective|start|commencement) date|(?:policy |cover |insurance )?effective (?:date|from)|policy (?:effective|start)|(?:policy|cover|insurance) (?:starts|from)|renewal (?:date|effective date)|start date)/i;
const endLabel = /(?:(?:policy|insurance|cover|coverage) (?:end|expiry|expiration) date|policy end|(?:policy|cover|insurance) (?:ends|expires|to)|expiry date|end date)/i;
const fields = {
  issueDate: rule(/(?:date issued|issue date|(?:date of issue)|issued on)/i, dates, date, "Issue date"),
  startDate: rule(startLabel, dates, date, "Policy start"),
  endDate: rule(endLabel, dates, date, "Policy end"),
  sumInsured: rule(/(?:contents (?:sum insured|insured amount)|sum insured (?:for )?contents|sum insured \(contents\))/i, identity,
    (text) => { const value = money(text); return value === "0.00" ? undefined : value; }, "Contents sum insured"),
  coverLevel: rule(/(?:contents cover level|cover level|level of cover|type of cover)/i, identity, cover, "Cover level"),
  basePremium: rule(/(?:base (?:policy )?premium|(?:insurance |policy )?premium excluding (?:levies and GST|GST and levies))/i, charges, money, "Base premium"),
  fireLevy: rule(/(?:fire (?:and|&) emergency(?: new zealand| nz)? levy|(?:FENZ|fire service) levy)/i, charges, money, "Fire and Emergency levy"),
  gst: rule(/(?:GST|goods and services tax)(?: \(15%\))?/i, charges, money, "GST"),
  totalPremium: rule(/(?:(?:total (?:annual )?premium|premium total)(?: \((?:incl\.?|including) GST\))?|annual premium incl\.? GST)/i, charges, money, "Total premium"),
  amountDue: rule(/(?:total )?(?:amount|payment) due/i, charges, money, "Amount due"),
  dueDate: rule(/(?:(?:premium|payment) due date|due date|payment due (?:by|on)|pay by)/i, charges, date, "Premium due date"),
  frequency: rule(/(?:payment frequency|frequency of payment|payment interval)/i, charges, frequency, "Payment frequency"),
  instalmentOptions: rule(/(?:instal+ment options|payment frequency options|available payment frequencies)/i, charges, instalments, "Instalment options"),
  instalmentAmount: rule(/(?:instal+ment amount|amount per instal+ment|each instal+ment)/i, charges, money, "Instalment amount"),
  standardExcess: rule(/(?:(?:contents )?standard excess|basic contents excess)/i, excesses, money, "Standard excess"),
  additionalExcess: rule(/(?:(?:contents )?(?:special|additional) excess)/i, excesses, money, "Additional excess"),
  naturalHazardExcess: rule(/(?:(?:non[- ]NHI Act )?(?:property )?natural hazard(?: damage)? excess|earthquake excess)/i, excesses, money, "Natural hazard excess"),
  methExcess: rule(/methamphetamine(?: contamination)? excess/i, excesses, money, "Methamphetamine contamination excess"),
  unoccupiedExcess: rule(/(?:unoccupied|unoccupancy|unoccupied (?:property|home)) excess/i, excesses, money, "Unoccupied property excess"),
  propertyReference: rule(/(?:insured (?:property|address|location)|(?:property|insured property) (?:reference|address|location)|address insured|situation of risk|risk address)/i, property, presence, "Insured property reference"),
  insuredParties: rule(/(?:insured party|insured parties|named insured(?:s)?|policyholders?|insured name(?:s)?)/i, dates, presence, "Insured parties"),
  occupancy: rule(/(?:declared occupancy|property occupancy|occupancy(?: type)?|who lives in the home\??)/i, property, (text) => matchChoice(text, [
    [/^(?:owner[- ]occupied|owner(?:s)? (?:lives?|resides?) in the home|the owner(?:s)? (?:lives?|resides?) (?:here|in the home)|I live in the home)$/i, "owner"],
    [/^(?:tenant[- ]occupied|rented(?: out)?|tenants? live in the home)$/i, "rented"],
    [/^(?:holiday (?:home|house)|used as a holiday home)$/i, "holiday"],
    [/^(?:unoccupied|vacant|no one lives in the home)$/i, "unoccupied"],
    [/^(?:shared (?:home|occupancy)|owner and tenants?)$/i, "shared"],
  ]), "Declared occupancy"),
  propertyType: rule(/(?:type of (?:property|home|dwelling)|property type|dwelling type|home type)/i, property, (text) => matchChoice(text, [
    [/^(?:house|(?:standalone|stand-alone|detached|freestanding) (?:house|home))$/i, "house"],
    [/^townhouse, terrace house or duplex$/i, "townhouseGroup"],
    [/^townhouse$/i, "townhouse"], [/^terrace house$/i, "terrace"], [/^duplex$/i, "duplex"],
    [/^apartment$/i, "apartment"], [/^(?:unit|flat|unit or flat)$/i, "unit"],
  ]), "Property type"),
  storeys: rule(/(?:number of storeys|storeys|how many storeys(?: does (?:the|your) home have)?\??)/i, property, storeys, "Number of storeys"),
  security: rule(/(?:security arrangements|home security|burglar alarm|security (?:system|alarm)|is (?:there|your home fitted with) (?:a |an )?(?:burglar |security )?alarm\??)/i, property, (text) => matchChoice(text, [
    [/^(?:monitored|monitored (?:burglar )?alarm)$/i, "monitored"],
    [/^(?:unmonitored|unmonitored (?:burglar )?alarm)$/i, "unmonitored"],
    [/^(?:none|no alarm|no (?:security system|burglar alarm))$/i, "no"],
  ]) ?? yesNo(text), "Security arrangements"),
  awayContents: rule(/(?:(?:declared )?contents (?:stored )?away(?: from (?:the |your )?(?:insured )?(?:home|property))?|contents stored off[- ]site)/i,
    [...property, "cover"], (text) => /^none$/i.test(text) ? "no" : /^listed separately$/i.test(text) ? "listed" : yesNo(text), "Contents stored away"),
  awayAmount: rule(/(?:declared )?contents (?:stored )?away (?:amount|sum insured)/i, [...property, "cover"], money, "Contents stored away amount"),
  lifestyle: rule(/lifestyle block contents and tools of trade/i, benefits, selection, "Lifestyle block contents and tools of trade"),
  aids: rule(/excess[- ]free spectacles,? dentures(?:,? and| &) hearing aids/i, benefits, selection, "Excess-free spectacles, dentures and hearing aids"),
  wordingEdition: rule(/(?:(?:applicable )?policy wording(?: (?:edition|version|reference|number|code))?|wording (?:edition|version|reference))/i,
    ["opening", "policy", "wording"], wording, "Policy wording edition"),
} as const;

export type ContentsField = keyof typeof fields | "brand" | "insurer" | "product" | "wordingRequired";
export type EditableContentsField = Exclude<ContentsField, "brand" | "product" | "wordingRequired">;
type ParsedField = keyof typeof fields;
const fieldEntries = Object.entries(fields) as [ParsedField, (typeof fields)[ParsedField]][];
export const contentsLegalInsurer = "IAG New Zealand Limited";
export const contentsMoneyFields = ["sumInsured", "basePremium", "fireLevy", "gst", "totalPremium", "amountDue",
  "instalmentAmount", "standardExcess", "additionalExcess", "naturalHazardExcess", "methExcess", "unoccupiedExcess", "awayAmount"] as const;
export const contentsDateFields = ["issueDate", "startDate", "endDate", "dueDate"] as const;
const premiumFields = new Set<EditableContentsField>(["basePremium", "fireLevy", "gst", "totalPremium", "amountDue", "dueDate",
  "frequency", "instalmentOptions", "instalmentAmount"]);
type Evidence = readonly [PageReference, ...PageReference[]];
type Fact = Extract<PolicyField<string>, { status: "explicit" | "unreadable" | "not-found" | "conflicting" }>;
export type ContentsPolicy = {
  kind: ContentsDocumentKind;
  identity: PageReference;
  fields: Record<ContentsField, Fact>;
};
export type ContentsRead = { policy: ContentsPolicy } | { issue: "unsupported" | "insufficient-evidence" | "classifier-error" };
type Page = { page: number; rows: Row[] };
type Recorded = { values: Map<string, Evidence>; unreadable?: Evidence };

const brandSignal = /^(?:AMI(?: Insurance)?|AMI Insurance \(AMI\)|(?:https?:\/\/)?(?:www\.)?ami\.co\.nz(?:\/[\w/-]*)?)$|\b(?:insured|insure .{1,60}) with AMI\b|\bAMI Insurance (?:is|as) (?:a |the )?business division\b|^AMI (?:(?:Standard |Premier )?Contents(?: Plus)? Insurance|Certificate of Currency|Renewal Policy Schedule)\b/i;
const productTitle = /^(?:(?:Your|AMI) |(?:Product|Insurance product):\s*)?(?:Contents(?: Plus)? Insurance|(?:Standard|Premier) Contents Insurance)$/i;
const certificateTitle = /^(?:Your |AMI )?Certificate of Currency$/i;
const renewalTitle = /^(?:Your |AMI )?(?:Renewal Policy Schedule|Policy Renewal Schedule)$/i;
const productPart = "(?:(?:Your |AMI )?(?:Contents(?: Plus)? Insurance|(?:Standard|Premier) Contents Insurance))";
const kindPart = "((?:Your |AMI )?(?:Certificate of Currency|Renewal Policy Schedule|Policy Renewal Schedule))";
const titleSeparator = "(?:\\s*[-–—:]\\s*|\\s+)";
const combinedTitle = new RegExp(`^(?:${productPart}${titleSeparator}${kindPart}|${kindPart}${titleSeparator}${productPart})$`, "i");
const renewalTemplate = /^Your renewal Contents(?: Plus)? Insurance Policy Schedule$/i;
const personalisedContentsTitle = /\bYour Contents(?: Plus)? Insurance\b/i;
const wrongTitle = /^(?:(?:your|AMI) )?(?:(?:home|house|building|car|vehicle|motor|travel|landlord(?:['’]s)?) insurance(?: |$)|(?:home plus and contents plus|policy wording|tax invoice|invoice|receipt|renewal invitation|certificate of insurance|amended policy schedule)(?: |$))/i;
const otherBrand = /^(?:State|Tower|AA|Westpac|NZI|Vero)(?: (?:Contents )?Insurance)?(?:\s*[-:–—]\s*.*)?$/i;
const otherBrandDisclosure = /^(?:State|Tower|AA|Westpac|NZI|Vero)(?: Insurance)?(?: \([^)]{1,25}\))? (?:is (?:a |the )?(?:business division|trading name) of|is underwritten by)\b/i;
const otherTradingName = /^IAG New Zealand Limited(?: \(IAG\))? (?:trades|trading) as (?!AMI\b)\S/i;
const explicitProvider = /^(?:(?:insurance )?provider|insurance brand|legal insurer|insurer)\s*:\s*(.+)$/i;
const recognisedProvider = /^(?:AMI(?: Insurance)?|IAG New Zealand Limited)\b/i;
const iagCompany = "IAG New Zealand Limited";
const iagAbbreviation = "\\(\\s*IAG\\s*\\)";
const iagName = `${iagCompany}(?:\\s*${iagAbbreviation})?`;
const legalInsurerPrefix = "^(?:(?:legal insurer|insurer)\\s*:?\\s*|AMI Insurance(?: \\(AMI\\))? is a business division of |(?:(?:this |your )?(?:policy|insurance|cover) is )?(?:underwritten|insured|issued) by )?";
const legalInsurerLine = new RegExp(`${legalInsurerPrefix}${iagName}(?:\\.|$)`, "i");
const legalInsurerEvidence = new RegExp(`${legalInsurerPrefix}${iagCompany}\\b`, "i");
const labelledIagEntityCell = new RegExp(`${legalInsurerPrefix}${iagCompany}\\s*${iagAbbreviation}\\.?$`, "i");
const iagAbbreviationCell = new RegExp(`^${iagAbbreviation}\\.?$`, "i");
const pageNumber = "page \\d+(?:\\s+(?:of|/)\\s+\\d+)?";
const footerPageNumber = new RegExp(`^${pageNumber}$`, "i");
const footerEntityWithPageNumber = new RegExp(
  `^(?:${pageNumber}\\s*\\|\\s*${iagCompany}\\s*${iagAbbreviation}|${iagCompany}\\s*${iagAbbreviation}\\s*\\|\\s*${pageNumber})$`, "i",
);
const precedingClause = /\b(?:about|and|by|for|from|mentions?|of|or|see|with)\s*[:–—]?$/i;
const followingClause = /^(?:[,;]|(?:and|for|is|may|or|was|were|who)\b)/i;
const headings: readonly (readonly [RegExp, Section])[] = [
  [/^(?:(?:your )?(?:policy details|insurance details|policy information|period of insurance|period of cover|renewal period|insurance period|cover period)|certificate details)$/i, "policy"],
  [/^(?:(?:your )?premium(?: (?:breakdown|details|summary))?|payment (?:details|options|summary)|tax invoice)$/i, "premium"],
  [/^(?:(?:your )?contents (?:cover|details|insurance details)|your cover|cover details|sums insured)$/i, "cover"],
  [/^(?:(?:your |insured )?property (?:details|information|declarations)|about (?:your|the) (?:property|home))$/i, "property"],
  [/^(?:your )?(?:contents )?optional (?:cover|benefits)$/i, "benefits"],
  [/^(?:your )?(?:contents )?(?:standard and additional )?excesses$/i, "excesses"],
  [/^(?:applicable )?(?:policy wording|supporting documents)$/i, "wording"],
  [/^(?:notes|important information|general information|examples|frequently asked questions|how to make a claim)$/i, "notes"],
];
const periodLabel = /(?:policy period|period of (?:insurance|cover)|renewal period|coverage period|cover period|insurance period)/i;
const coverSumLabel = fieldLabel(/sum insured/i);
const headingText = (text: string) => text.replace(/:\s*$/, "");
const rowText = ({ cells }: Row) => cells.map(({ text }) => text).join(" ");
const safeLength = (text: string) => text.length > 200 ? "" : text;

function classificationText(text: string) {
  return headingText(text.normalize("NFKC").replace(/[\u00AD\u200B\uFEFF]/g, "").replace(/\s+/g, " ").trim());
}

function hasIagDisclosure(row: Row, rowPattern: RegExp) {
  const text = classificationText(rowText(row));
  if (!/\bIAG New Zealand Limited\b/i.test(text)) return false;
  if (rowPattern.test(text) || footerEntityWithPageNumber.test(text)) return true;
  const cells = row.cells.map((cell) => ({ ...cell, text: classificationText(cell.text) }));
  for (const [index, cell] of cells.entries()) {
    const previous = cells[index - 1];
    const next = cells[index + 1];
    const splitAbbreviation = !!next && iagAbbreviationCell.test(next.text);
    const entity = splitAbbreviation ? `${cell.text} ${next.text}` : cell.text;
    if (!labelledIagEntityCell.test(entity)) continue;
    const last = splitAbbreviation ? next : cell;
    const following = cells[index + (splitAbbreviation ? 2 : 1)];
    // Inspect a complete entity cell independently of other footer columns, while
    // leaving an IAG mention inside a multi-cell sentence unresolved.
    if (previous && !footerPageNumber.test(previous.text) &&
      (cell.x - previous.right < 24 || precedingClause.test(previous.text))) continue;
    if (following && !footerPageNumber.test(following.text) &&
      (following.x - last.right < 24 || followingClause.test(following.text))) continue;
    return true;
  }
  return false;
}

function conflictingProvider({ rows }: Page) {
  return rows.some((row) => {
    const text = classificationText(rowText(row));
    const provider = explicitProvider.exec(text)?.[1];
    return otherBrandDisclosure.test(text) || otherTradingName.test(text) || !!provider && !recognisedProvider.test(provider);
  });
}

function renewalTemplateAt(header: readonly Row[], index: number) {
  let text = "";
  for (let offset = 0; offset < 3 && index + offset < header.length; offset++) {
    const row = header[index + offset];
    const previous = header[index + offset - 1];
    // Only reconstruct a heading on the same page, from nearby, aligned visual rows.
    if (offset && (previous.y - row.y > 55 || Math.abs(previous.cells[0].x - row.cells[0].x) > 32)) break;
    text = classificationText(`${text} ${rowText(row)}`);
    if (renewalTemplate.test(text)) return text;
    if (!/^Your renewal(?: |$)/i.test(text)) break;
  }
}

function classificationFailure(gate: ContentsClassificationGate, trace?: ContentsClassificationTrace) {
  if (process.env.NODE_ENV === "development" && trace) trace.gate = gate;
  const insufficient = gate === "no-visual-text" || gate === "missing-contents-heading" || gate === "missing-document-type-heading" ||
    gate === "missing-ami-reference-and-specific-template" || gate === "missing-iag-disclosure";
  return { issue: insufficient ? "insufficient-evidence" as const : "unsupported" as const };
}

function identify(pages: readonly Page[], trace?: ContentsClassificationTrace, footer?: (y: number) => boolean) {
  const first = pages[0];
  if (!first) return classificationFailure("no-visual-text", trace);
  // Read only the leading title area. A later reference to another product or attachment is not a title.
  const header = first.rows.slice(0, 16);
  const products = new Set<string>();
  let kind: ContentsDocumentKind | undefined;
  let brandPage: number | undefined;
  let personalisedContents = false;
  let hasRenewalTemplate = false;
  let rejection: ContentsClassificationGate | undefined;
  for (const [index, row] of header.entries()) {
    const texts = [rowText(row), ...row.cells.map(({ text }) => text)];
    const next = header[index + 1];
    if (row.cells.length === 1 && next?.cells.length === 1 && row.y - next.y <= 28) {
      texts.push(rowText(row) + " " + rowText(next));
    }
    const variants = texts.map(classificationText).map(safeLength).filter(Boolean);
    if (variants.some((text) => otherBrand.test(text))) rejection ??= "other-brand-heading";
    if (!kind && variants.some((text) => wrongTitle.test(text))) rejection ??= "unsupported-document-heading";
    if (kind && variants.some((text) => /^(?:(?:your|AMI) )?(?:home|house|car|vehicle|motor|travel|landlord(?:['’]s)?) insurance(?: |$)/i.test(text))) {
      rejection ??= "conflicting-insurance-category";
    }
    const template = renewalTemplateAt(header, index);
    if (template) variants.push(template);
    if (process.env.NODE_ENV === "development" && trace && variants.length) trace.headingNormalizationSucceeded = true;
    for (const text of variants) {
      const pair = combinedTitle.exec(text);
      const renewal = renewalTemplate.test(text);
      if (productTitle.test(text) || pair || renewal) {
        personalisedContents ||= !renewal && personalisedContentsTitle.test(text);
        // Keep the product level only if the title names it explicitly.
        const titleLevel = /\b(Contents Plus|Standard Contents|Premier Contents) Insurance\b/i.exec(text)?.[1].toLowerCase();
        if (titleLevel === "contents plus") products.add("Contents Plus Insurance");
        else if (titleLevel === "standard contents") products.add("Standard Contents Insurance");
        else if (titleLevel === "premier contents") products.add("Premier Contents Insurance");
        else products.add("Contents Insurance");
      }
      const title = pair?.[1] ?? pair?.[2] ?? text;
      const match = certificateTitle.test(title) ? "currency-certificate" : renewal || renewalTitle.test(title) ? "renewal-schedule" : undefined;
      if (process.env.NODE_ENV === "development" && trace) {
        trace.certificateHeadingDetected ||= match === "currency-certificate";
        trace.renewalScheduleHeadingDetected ||= match === "renewal-schedule";
      }
      if (kind && match && kind !== match) rejection ??= "conflicting-document-types";
      kind ??= match;
      hasRenewalTemplate ||= renewal;
    }
    if (rejection && (process.env.NODE_ENV !== "development" || !trace)) return classificationFailure(rejection);
  }
  for (const page of pages.slice(0, 2)) {
    if (page.rows.some((row) => row.cells.some(({ text }) => brandSignal.test(classificationText(text))) ||
      brandSignal.test(classificationText(rowText(row))))) {
      brandPage = page.page;
      break;
    }
  }
  const disclosure = brandPage === undefined ? legalInsurerLine : legalInsurerEvidence;
  const insurerPages = pages.filter(({ rows }) => rows.some((row) => hasIagDisclosure(row, disclosure))).map(({ page }) => page);
  if (process.env.NODE_ENV === "development" && trace) {
    trace.headingPage = first.page;
    trace.contentsHeadingDetected = products.size > 0;
    trace.amiReferenceDetected = brandPage !== undefined;
    trace.iagDisclosureDetected = insurerPages.length > 0;
    const footerRows = footer ? pages.find(({ page }) => page === 1)?.rows.filter(({ y }) => footer(y)) ?? [] : [];
    trace.page1FooterTextIncluded = footerRows.length > 0;
    trace.page1FooterIagPhraseDetected = footerRows.some((row) => /\bIAG New Zealand Limited\b/i.test(classificationText(rowText(row))));
    trace.page1FooterIagDisclosureDetected = footerRows.some((row) => hasIagDisclosure(row, disclosure));
  }
  if (rejection) return classificationFailure(rejection, trace);
  if (!products.size) return classificationFailure("missing-contents-heading", trace);
  if (!kind) return classificationFailure("missing-document-type-heading", trace);
  if (pages.some(conflictingProvider)) return classificationFailure("conflicting-provider-disclosure", trace);
  if (brandPage === undefined) {
    const recognisedTemplate = kind === "currency-certificate" ? personalisedContents : hasRenewalTemplate;
    if (!recognisedTemplate) return classificationFailure("missing-ami-reference-and-specific-template", trace);
    if (!insurerPages.length) return classificationFailure("missing-iag-disclosure", trace);
  }
  const specificProducts = [...products].filter((product) => product !== "Contents Insurance");
  if (specificProducts.length > 1) return classificationFailure("conflicting-contents-products", trace);
  if (process.env.NODE_ENV === "development" && trace) trace.gate = "accepted";
  const document: PolicyDocument = { id: kind, kind: kind === "currency-certificate" ? "certificate" : "schedule" };
  return { kind, titlePage: first.page, brandPage, insurerPages, document, product: specificProducts[0] ?? "Contents Insurance" };
}

type Column = { x: number; stop: number };
function valueColumn(row: Row): Column | undefined {
  const [label, value, notes] = row.cells;
  if (!label || !value || !/^(?:field|description|item|detail|benefit|optional benefit|cover|excess|payment item)$/i.test(label.text)) return;
  if (!/^(?:value|amount(?: \(NZD\))?|selection|selected|added to (?:your |the )?policy|yes\s*\/\s*no)$/i.test(value.text)) return;
  return { x: value.x - 18, stop: notes ? notes.x - 10 : Infinity };
}

function labelMatch(label: RegExp, text: string) {
  if (!safeLength(text)) return;
  return label.exec(text);
}

function fieldMatch(row: Row, next: Row | undefined, section: Section) {
  const label = row.cells[0];
  if (!label) return;
  const continuation = next?.cells[0];
  const adjacent = continuation && next && row.y - next.y <= 22 && Math.abs(continuation.x - label.x) <= 12;
  for (const [key, spec] of fieldEntries) {
    if (key === "startDate" || key === "endDate") continue;
    if (!spec.section.includes(section)) continue;
    const match = labelMatch(spec.label, label.text) ??
      (key === "sumInsured" && section === "cover" ? labelMatch(coverSumLabel, label.text) : undefined);
    if (match) return { key, spec, inline: match[1], wrapped: false };
    if (adjacent && (key === "lifestyle" || key === "aids" || key === "naturalHazardExcess" || key === "methExcess")) {
      const wrapped = labelMatch(spec.label, label.text + " " + continuation.text);
      if (wrapped) return { key, spec, inline: wrapped[1], wrapped: true };
    }
  }
}

function rowValueCells(row: Row, column: Column | undefined) {
  return row.cells.slice(1).filter(({ x }) => !column || x >= column.x && x < column.stop);
}

function rowValues(row: Row, column: Column | undefined, inline?: string) {
  return [...(inline?.trim() ? [inline] : []), ...rowValueCells(row, column).map(({ text }) => text)];
}

const dateFragmentGap = 24;
const dateContinuation = /^(?:\d|midnight\b|at\s+(?:\d|midnight\b)|[ap]\s*\.?\s*m\s*\.?$|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b)/i;

function joinedDateCells(cells: readonly Cell[]) {
  if (cells.some((cell, index) => index && cell.x - cells[index - 1].right > dateFragmentGap)) return "";
  return safeLength(cells.map(({ text }) => text).join(" "));
}

const coverageLabel = (label: RegExp) => new RegExp(
  `^(?:${label.source})(?:\\s*[:–—]\\s*(.*)|\\s+((?:\\d|midnight\\b|from\\b).*)|$)$`, "i",
);
const coverageLabels = {
  startDate: coverageLabel(startLabel), endDate: coverageLabel(endLabel), period: coverageLabel(periodLabel),
  from: coverageLabel(/from/), to: coverageLabel(/to/),
};
const renewalOpeningLabels = { startDate: coverageLabel(/policy start(?: date)?/), endDate: coverageLabel(/policy end(?: date)?/) };
const wrapCoverageLabel = /^(?:policy(?: (?:start|end))?|period(?: of)?|period of (?:insurance|cover))$/i;

function dateLabelOnRow(row: Row, label: RegExp) {
  let text = "";
  let anchor: { inline?: string; count: number } | undefined;
  for (const [index, cell] of row.cells.entries()) {
    if (index && cell.x - row.cells[index - 1].right > dateFragmentGap) break;
    text = `${text} ${cell.text}`.trim();
    if (!safeLength(text)) break;
    const match = labelMatch(label, text);
    if (match) anchor = { inline: (match[1] ?? match[2])?.trim(), count: index + 1 };
  }
  return anchor;
}

function nearbyRow(row: Row, next: Row | undefined): next is Row {
  return !!next && row.y - next.y <= 22;
}

function dateAnchor(rows: readonly Row[], index: number, label: RegExp) {
  const row = rows[index];
  const first = row.cells[0];
  const next = rows[index + 1];
  // A wrapped label stays in the same left-hand column, even when the value starts earlier.
  if (wrapCoverageLabel.test(first.text) && nearbyRow(row, next) && Math.abs(next.cells[0].x - first.x) <= 12) {
    const wrapped = dateLabelOnRow({ ...next, cells: [
      { ...next.cells[0], text: `${first.text} ${next.cells[0].text}` }, ...next.cells.slice(1),
    ] }, label);
    if (wrapped) return { ...wrapped, index: index + 1, x: first.x, preceding: row.cells.slice(1) };
  }
  const anchor = dateLabelOnRow(row, label);
  if (anchor) return { ...anchor, index, x: first.x, preceding: [] };
}

function dateValue(rows: readonly Row[], anchor: NonNullable<ReturnType<typeof dateAnchor>>, column?: Column) {
  const row = rows[anchor.index];
  const withinColumn = ({ x }: Cell) => !column || x >= column.x && x < column.stop;
  const preceding = anchor.preceding.filter(withinColumn);
  const cells = row.cells.slice(anchor.count).filter(withinColumn);
  const valueX = preceding[0]?.x ?? (anchor.inline ? undefined : cells[0]?.x);
  const parts = [joinedDateCells(preceding), anchor.inline, joinedDateCells(cells)];
  let index = anchor.index;
  if ((preceding.length && !parts[0]) || (cells.length && !parts[2]) ||
    (anchor.inline && cells.length && cells[0].x - row.cells[anchor.count - 1].right > dateFragmentGap)) return { index, text: "" };
  const text = () => safeLength(parts.filter(Boolean).join(" ").trim());
  // Follow only a nearby aligned value or a time on its own line. A new label ends the value.
  for (let offset = 1; offset <= 2; offset++) {
    const next = rows[index + 1];
    if (!nearbyRow(rows[index], next) || !withinColumn(next.cells[0])) break;
    const aligned = valueX ?? (column ? column.x + 18 : anchor.x);
    if (Math.abs(next.cells[0].x - aligned) > 18 && (valueX !== undefined || next.cells[0].x < anchor.x)) break;
    const fragment = joinedDateCells(next.cells.filter(withinColumn));
    if (!dateContinuation.test(fragment)) break;
    // A second date in the same value area makes the association ambiguous.
    parts.push(fragment);
    index++;
  }
  return { index, text: text() };
}

function periodColumnDate(rows: readonly Row[], index: number, header: readonly Cell[], anchor: Cell) {
  const nextColumn = header.find(({ x }) => x > anchor.x);
  const stop = nextColumn ? nextColumn.x - 18 : Infinity;
  function columnText(row: Row) {
    const cells = row.cells.filter(({ x }) => x >= anchor.x - 18 && x < stop);
    if (!cells.length || Math.abs(cells[0].x - anchor.x) > 18) return "";
    const separateCell = cells.findIndex((cell, index) => index > 0 && cell.x - cells[index - 1].right > dateFragmentGap);
    return joinedDateCells(separateCell < 0 ? cells : cells.slice(0, separateCell));
  }
  let text = columnText(rows[index]);
  for (let i = index + 1; text && i <= index + 2; i++) {
    const next = rows[i];
    if (!nearbyRow(rows[i - 1], next) || !dateContinuation.test(next.cells[0].text)) break;
    const fragment = columnText(next);
    if (!dateContinuation.test(fragment)) break;
    text += " " + fragment;
  }
  return policyDate(safeLength(text));
}

function policyRange(text: string) {
  const range = /^(?:from\s+)?(.+?)(?:\s+to\s+|\s+[-–—]\s+)(.+)$/i.exec(safeLength(text));
  if (range) return { startDate: policyDate(range[1]), endDate: policyDate(range[2]) };
}

function readPeriod(rows: readonly Row[], index: number, period: ReturnType<typeof dateAnchor>) {
  const heading = rows[index];
  const tail = period ? heading.cells.slice(period.count) : [];
  const header = tail.length >= 2 ? tail : rows[index + 1]?.cells ?? [];
  const valuesIndex = index + (tail.length >= 2 ? 1 : 2);
  const values = rows[valuesIndex];
  const from = header.find(({ text }) => /^(?:from|start date)$/i.test(text));
  const to = header.find(({ text }) => /^(?:to|end date)$/i.test(text));
  if (from && to && values && from.x < to.x && heading.y - values.y <= 44 && values.cells[0].x >= from.x - 18) {
    return { startDate: periodColumnDate(rows, valuesIndex, header, from), endDate: periodColumnDate(rows, valuesIndex, header, to) };
  }
  if (!period) return;
  const rangeText = [period.inline, joinedDateCells(tail)].filter(Boolean).join(" ");
  if (period.inline || tail.length) return policyRange(rangeText) ?? { startDate: undefined, endDate: undefined };
  // A stacked From/To pair belongs to the period only while its rows are contiguous.
  const start = nearbyRow(heading, rows[index + 1]) && dateAnchor(rows, index + 1, coverageLabels.from);
  const startValue = start ? dateValue(rows, start) : { index, text: "" };
  const range = policyRange(startValue.text);
  if (range) return range;
  const endIndex = startValue.index + 1;
  const end = nearbyRow(rows[startValue.index], rows[endIndex]) && dateAnchor(rows, endIndex, coverageLabels.to);
  return { startDate: policyDate(startValue.text), endDate: end ? policyDate(dateValue(rows, end).text) : undefined };
}

export function readContentsPolicy(textPages: readonly (readonly LayoutTextItem[])[], trace?: ContentsClassificationTrace,
  footer?: (y: number) => boolean): ContentsRead {
  let pages: Page[];
  let recognised: ReturnType<typeof identify>;
  try {
    if (process.env.NODE_ENV === "development" && trace) {
      trace.invoked = true;
      trace.page1FooterGeometryExcludedItems = footer ? (textPages[0] ?? []).filter((item) =>
        footer(item.transform[5]) && !!item.str.trim() && !!layoutExclusion(item)).length : 0;
    }
    pages = textPages.map((items, index) => ({ page: index + 1, rows: visualRows(items) })).filter(({ rows }) => rows.length);
    recognised = identify(pages, trace, footer);
  } catch {
    if (process.env.NODE_ENV === "development" && trace) trace.gate = "classifier-exception";
    return { issue: "classifier-error" };
  }
  if ("issue" in recognised) return recognised;
  const { document, kind, titlePage, brandPage, insurerPages, product } = recognised;
  const records = new Map<ContentsField, Recorded>();
  const ref = (page: number, excerpt: string): PageReference => ({ document, page, excerpt });
  function record(field: ContentsField, value: string | undefined, reference: PageReference) {
    let entry = records.get(field);
    if (!entry) {
      entry = { values: new Map() };
      records.set(field, entry);
    }
    if (value === undefined) {
      entry.unreadable ??= [reference];
      return;
    }
    const previous = entry.values.get(value);
    if (!previous && entry.values.size < 3) entry.values.set(value, [reference]);
    else if (previous && previous.length < 3 && !previous.some((item) => item.page === reference.page)) entry.values.set(value, [...previous, reference]);
  }

  if (brandPage !== undefined) record("brand", "AMI", ref(brandPage, "AMI brand reference"));
  else {
    record("brand", "AMI", ref(titlePage, "AMI Contents heading and IAG insurer identification"));
    record("brand", "AMI", ref(insurerPages[0], "Legal insurer disclosure supporting AMI identification"));
  }
  record("product", product, ref(titlePage, "Contents Insurance title"));
  for (const page of insurerPages) record("insurer", contentsLegalInsurer, ref(page, "Legal insurer disclosure"));
  let section: Section = "opening";
  for (const page of pages) {
    let column: Column | undefined;
    let hasPageSection = false;
    for (const [index, row] of page.rows.entries()) {
      const label = row.cells[0]?.text ?? "";
      const next = page.rows[index + 1];
      const text = safeLength(rowText(row));
      const title = row.cells.length === 1 && matchChoice(headingText(label), headings) as Section | false | undefined;
      if (title) {
        section = title;
        column = undefined;
        hasPageSection = true;
      }
      const period = dateAnchor(page.rows, index, coverageLabels.period);
      // A new page's labelled period can precede its first section heading.
      const leadingPeriod = period && !hasPageSection && index < 8;
      if (/\b(?:must|should) be read (?:together |in conjunction )?with (?:the |your |this )?(?:applicable )?policy wording\b/i.test(text)) {
        record("wordingRequired", "yes", ref(page.page, "Policy wording dependency"));
      }
      if (section === "notes" && !leadingPeriod) continue;
      if (kind === "currency-certificate" && section === "premium") continue;
      const foundColumn = valueColumn(row);
      if (foundColumn) { column = foundColumn; continue; }
      if (column && row.cells[0].x >= column.x) continue;

      const inDateSection = (dates as readonly Section[]).includes(section);
      if (inDateSection || leadingPeriod || period && kind === "renewal-schedule" && page.page === 3) {
        if (period || title === "policy") {
          const range = readPeriod(page.rows, period?.index ?? index, period);
          if (range) {
            record("startDate", range.startDate, ref(page.page, "Policy period — From"));
            record("endDate", range.endDate, ref(page.page, "Policy period — To"));
          }
        }
      }
      if (inDateSection || kind === "renewal-schedule" && page.page === 1) {
        const labels = inDateSection ? coverageLabels : renewalOpeningLabels;
        for (const field of ["startDate", "endDate"] as const) {
          const anchor = dateAnchor(page.rows, index, labels[field]);
          if (anchor) record(field, policyDate(dateValue(page.rows, anchor, column).text), ref(page.page, fields[field].evidence));
        }
      }
      const match = fieldMatch(row, next, section);
      if (!match || kind === "currency-certificate" && premiumFields.has(match.key)) continue;
      const candidates = rowValues(row, column, match.wrapped ? undefined : match.inline);
      if (match.wrapped && next) candidates.push(...rowValues(next, column, match.inline));
      // Neighboring notes and totals cannot fill a blank. Follow a value to the next line only inside a labelled value column.
      if (!candidates.length && column && next && !match.wrapped && row.y - next.y <= 20 &&
        next.cells.length === 1 && next.cells[0].x >= column.x && next.cells[0].x < column.stop) candidates.push(next.cells[0].text);
      const value = candidates.length === 1 ? match.spec.parse(safeLength(candidates[0])) : undefined;
      record(match.key, value, ref(page.page, match.spec.evidence));
    }
  }

  const result = {} as Record<ContentsField, Fact>;
  for (const key of [...Object.keys(fields), "brand", "insurer", "product", "wordingRequired"] as ContentsField[]) {
    const entry = records.get(key);
    const candidates = entry ? [...entry.values].map(([value, evidence]) => ({ value, evidence })) : [];
    result[key] = candidates.length > 1 ? { status: "conflicting", candidates: [candidates[0], candidates[1], ...candidates.slice(2)] } :
      candidates.length === 1 ? { status: "explicit", ...candidates[0], userReview: "pending" } :
      entry?.unreadable ? { status: "unreadable", evidence: entry.unreadable } : { status: "not-found", searched: [document] };
  }
  return { policy: { kind, identity: ref(titlePage, kind === "currency-certificate" ? "Certificate of Currency title" : "Renewal Policy Schedule title"), fields: result } };
}

export type ContentsReview =
  | { status: "explicit" | "user"; value: string; evidence: readonly PageReference[] }
  | { status: "not-found" | "unreadable" | "conflicting" | "cleared" | "invalid"; evidence: readonly PageReference[] };
export function resolveContentsField(field: ContentsField, source: Fact, draft?: string): ContentsReview {
  if (draft !== undefined) {
    const text = draft.trim();
    if (!text) return { status: "cleared", evidence: [] };
    const editable = field as ParsedField;
    const options = contentsChoices[editable as keyof typeof contentsChoices] as readonly string[] | undefined;
    let value: string | undefined;
    if (field === "insurer") value = text === contentsLegalInsurer ? text : undefined;
    else if (field === "instalmentOptions") {
      const choices: readonly string[] = contentsChoices.frequency;
      const tokens = text.split(",");
      if (tokens.every((token) => choices.includes(token))) value = [...new Set(tokens)].join(",");
    } else if (field === "propertyReference" || field === "insuredParties") value = text === "stated" ? text : undefined;
    else if (options?.includes(text)) value = text;
    else if (Object.hasOwn(fields, editable)) value = fields[editable].parse(safeLength(text));
    return value === undefined ? { status: "invalid", evidence: [] } : { status: "user", value, evidence: [] };
  }
  if (source.status === "explicit" || source.status === "unreadable") return source;
  if (source.status === "conflicting") return { status: "conflicting", evidence: source.candidates.flatMap(({ evidence }) => evidence) };
  return { status: "not-found", evidence: [] };
}

export function checkContentsPremium(get: (field: ContentsField) => string | undefined) {
  const [base, levy, gst, total] = (["basePremium", "fireLevy", "gst", "totalPremium"] as const).map((field) => {
    const value = get(field);
    return value === undefined ? null : parseNzdCents(value);
  });
  if (base === null || levy === null || gst === null || total === null) return "incomplete";
  return base + levy + gst === total ? "matches" : "mismatch";
}
