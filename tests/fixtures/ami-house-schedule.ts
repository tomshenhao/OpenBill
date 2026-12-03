import { syntheticPdf } from "./electricity-bills.ts";

export const privateTokens = ["FICTIONAL CUSTOMER KOWHAI", "999 Fictional Test Lane", "SYNTHETIC-POLICY-917"];
type Layout = "columns" | "inline" | "stacked";
type Options = {
  amended?: boolean; annual?: string | false; adjustment?: string; sum?: string | false;
  conflict?: boolean; badPeriod?: boolean; replacement?: boolean; layout?: Layout;
  unsupported?: "renewal" | "ambiguous" | "contents" | "car" | "travel" | "wording" | "invoice" | "other brand";
};

export function amiSchedulePages(options: Options = {}) {
  const layout = options.layout ?? "columns";
  const pair = (label: string, value: string) => {
    if (layout === "inline") return [`${label}: ${value}`];
    if (layout === "stacked") return [label, value];
    return [[[465, value], [45, label]] as const];
  };
  const link = options.unsupported === "other brand" ? "Other Insurance" : "AMI";
  const title = options.unsupported === "renewal" ? ["Home Insurance Renewal Notice"]
    : options.unsupported === "contents" ? ["Contents Insurance Policy Schedule"]
      : options.unsupported === "car" ? ["Car Insurance Policy Schedule"]
        : options.unsupported === "travel" ? ["Travel Insurance Policy Schedule"]
      : options.unsupported === "wording" ? ["Home Insurance Policy Wording"]
        : options.unsupported === "invoice" ? ["Premium Invoice"]
          : options.amended ? ["Your amended", "Home Insurance", "Policy Schedule"]
            : ["Your Home Insurance Policy Schedule"];
  const annual = options.annual ?? "$1,876.42";
  const sum = options.sum ?? "$764,321.00";

  return [
    [link, ...title, ...(options.unsupported === "ambiguous" ? ["Amended Home Insurance Policy Schedule"] : []),
      ...privateTokens, "Policy details", ...pair("Period of insurance", options.badPeriod ? "01/07/2027 to 01/07/2026" : "1 July 2026 to 01/07/2027"),
      ...(options.amended ? pair("Amendment effective date", "27/08/2026") : []),
      "Premium details", ...(annual ? pair("Annual premium", annual) : []), ...pair("Payment frequency", "Monthly instalments"),
      ...(options.amended ? [...pair("Total adjusted premium", options.adjustment ?? "$0.00"),
        ...(options.adjustment ? pair("Amendment amount", options.adjustment) : [])] : []),
      ...pair("GST amount", "$51.24"), "IAG New Zealand Limited (IAG)", "HOMAMD Issued at 3:45PM on 20/06/2026"],
    ["Home details", ...pair("Cover level", "Home Plus"), ...pair("Property type", "Standalone house"),
      ...pair("Declared occupancy", "Owner occupied"), ...pair("Year built", "1982"), ...pair("Floor area of home and attached garage (in square metres)", "184"),
      ...pair("Number of storeys", "2"), ...(sum ? pair("Home sum insured", sum) : []),
      ...pair("Basis of settlement", options.replacement ? "Replacement" : "Sum insured replacement"),
      ...pair("Natural Hazards Cover", "$221,000.00"), "Excesses", ...pair("Standard excess", "$650.00"),
      ...pair("Non-NHI Act property natural hazard damage excess", "$5,100.00"), ...pair("Methamphetamine contamination excess", "$2,300.00"),
      ...pair("Voluntary excess", "$125.00")],
    ["Optional benefits", "Added to policy", ...pair("Excess-free glass and bathroom fixtures", "YES - Subject to policy wording"),
      ...pair("Additional costs for heritage homes", "NO"), ...pair("Matching floor coverings", "Available to purchase"),
      ...(options.conflict ? ["Home details", ...pair("Home sum insured", "$435,000.00")] : []),
      "General policy information", ...pair("Basis of settlement", options.replacement ? "Sum insured replacement" : "Replacement"),
      ...pair("Optional benefit", "Lifestyle block fencing"), "Exclusions can appear in the full policy wording."],
  ];
}

export function amiScheduleFixture(options: Options = {}) {
  return syntheticPdf(amiSchedulePages(options));
}

export function amiSixPageSchedule(amended = true): (string | readonly (readonly [number, string])[])[][] {
  const [front, property, benefits] = amiSchedulePages({ amended, annual: !amended && "$1,876.42" });
  const title = amended ? [[[56, "Your"], [100, "amended"]]] as const : [];
  return [
    [
      ...title,
      [[345, "Policy details"], [90, "Insur"], [115, "ance"], [45, "Home"]] as const,
      [[156, "Schedule"], [103, "Policy"], [345, privateTokens[0]]] as const,
      "Thank you for choosing to insure your property with AMI.",
      ...(amended ? ["This document is your amended Policy Schedule effective from 27 August 2026."] : []),
      ...front.slice(amended ? 4 : 2).filter((row) => row !== "IAG New Zealand Limited (IAG)"),
    ],
    ["Additional schedule information"],
    property,
    ["Policy information continued"],
    benefits,
    [
      [[120, "/policy-documents"], [45, "ami.co.nz"]] as const,
      [[156, "Limited (IAG)"], [45, "IAG New"], [98, "Zealand"]] as const,
    ],
  ];
}

export function amiSixPageFixture(amended = true) {
  return syntheticPdf(amiSixPageSchedule(amended));
}

export function amiAmendmentWithWrappedFields() {
  const pages = amiSixPageSchedule();
  const overview = pages[0].indexOf("Policy details");
  pages[0] = [
    ...pages[0].slice(0, overview),
    "Policy details",
    "Period of",
    [[335, "to"], [155, "4:00pm on 1 July 2026"], [45, "insurance"], [365, "1 July 2027 at 4:00pm"]],
    "Premium details",
    "Total adjusted premium: $0.00",
  ];
  pages[2] = [
    "Home details",
    [[280, "Town"], [45, "Property"], [102, "ty"], [115, "pe"], [308, "house"]],
    "How is your home",
    [[300, "Owner occupied"], [45, "used?"]],
    "Cover level: Home Plus",
    "Home sum insured: $764,321.00",
    "Basis of settlement: Sum insured replacement",
    "Natural Hazards Cover",
    [[315, "$221,000.00"], [45, "(NHCover)"]],
    "Applicable excesses",
    "Standard excess: $650.00",
    [[440, "$9,500.00"], [45, "Special natural hazard"]],
    "excess",
    "Methamphetamine contamination",
    [[420, "$2,300.00"], [45, "excess"]],
  ];
  pages[4] = [
    [[400, "Added to your"], [45, "Optional benefits"], [300, "Offered"]],
    [[400, "policy?"]],
    [[400, "YES"], [45, "Excess-free glass and"], [300, "NO"]],
    "bathroom fixtures",
    [[400, "NO"], [45, "Additional costs for heritage homes"], [300, "YES"]],
    [[300, "YES"], [45, "Matching floor coverings"]],
  ];
  return pages;
}

export function amiAmendmentWithWrappedFieldsPdf() {
  return syntheticPdf(amiAmendmentWithWrappedFields());
}

export function amiAcceptanceLayout() {
  const pages = amiSixPageSchedule();
  pages[0] = [
    ...pages[0].slice(0, 4),
    "This document is your amended",
    [[70, "Policy Schedule effective from"]],
    [[100, "12:01 a.m., 2 October 2026."]],
    "Period of insurance",
    "Times apply in New Zealand",
    "The dates are shown in the table",
    [[365, "To"], [170, "From"]],
    [[365, "17 April 2027"], [197, "17 April 2026"]],
    "Premium details",
    "Total adjusted premium: $0.00",
    "HOMAMD Issued at 3:45PM on 02/10/2026",
  ];
  pages[1] = [
    "Home Insurance Policy Schedule",
    "Policy details",
    [[450, "17 April 2027"], [45, "Policy end date"]],
    "Policy start date",
    [[92, "17 April 2026"]],
    "Home details",
    [[103, "ty"], [45, "Property"]],
    [[460, "Shown for this home"], [73, "pe"], [180, "Townhouse, Terrace House or Duplex"]],
    [[462, "Declared use"], [45, "Occupancy"], [180, "Owner lives in the home"]],
    "Cover level: Home Plus",
    "Home sum insured: $764,321.00",
    "Basis of settlement: Sum insured replacement",
  ];
  pages[2] = ["Home Insurance Policy Schedule", "Schedule continuation"];
  pages[3] = [
    "Home Insurance Policy Schedule",
    "Excesses",
    [[45, "Cover and excess"], [290, "Amount"], [442, "Description"]],
    [[442, "excluding GST"], [45, "Natural Hazards Cover"], [290, "NZD 300,000"]],
    "Standard excess: $650.00",
    "Natural hazard",
    [[453, "As shown in the schedule"], [72, "special"], [308, "$5,000"]],
    [[72, "excess"]],
    "Methamphetamine",
    [[72, "contamination"], [308, "$2,500"]],
    [[72, "excess"]],
    "Optional benefits",
    [[445, "Description"], [45, "Benefit"], [345, "Included?"]],
    [[445, "Refer to the wording"], [345, "Y"], [357, "ES"], [45, "Excess-free glass"]],
    [[69, "and bathroom"]],
    [[69, "fixtures"]],
    [[445, "YES"], [345, "NO"], [45, "Matching floor coverings"]],
    [[345, "NO"], [45, "Additional costs for"]],
    [[69, "heritage homes"]],
  ];
  pages[4] = [
    "Home Insurance Policy Schedule",
    "General policy information",
    "Optional benefits",
    [[345, "Included?"], [45, "Benefit"]],
    "Matching floor coverings: YES",
    "Lifestyle block fencing: YES",
    "Natural Hazards Cover $400,000",
  ];
  return pages;
}

export function amiAcceptanceLayoutPdf() {
  return syntheticPdf(amiAcceptanceLayout());
}

export function amiRemainingFieldsLayout() {
  const pages = amiAcceptanceLayout();
  pages[0] = [
    ...pages[0].slice(0, 4),
    "This document is your amended Policy Schedule effective from",
    [[92, "12:01 a.m. on"]],
    [[92, "9 November 2026."]],
    "Period of insurance",
    [[356, "To"], [174, "From"]],
    [[356, "23 May 2027"], [174, "23"]],
    [[174, "May 2026"]],
    "Premium details", "Total adjusted premium: $0.00",
  ];
  pages[1] = [
    "Home Insurance Policy Schedule", "Policy details",
    [[45, "Policy start date"], [210, "23 May"]], [[210, "2026"]],
    "Home details", [[45, "Declared occupancy"], [210, "Owner lives in"]],
    [[210, "the home"], [450, "As declared"]],
    "Cover level: Home Plus", "Home sum insured: $764,321.00", "Basis of settlement: Sum insured replacement",
  ];
  pages[3] = [
    "Home Insurance Policy Schedule",
    "Cover and excesses",
    [[445, "Description"], [310, "Amount (NZD)"], [45, "Cover and excess"]],
    [[445, "excluding GST"], [310, "$300,000"], [178, "Limit"], [45, "NHCover"]],
    "Standard excess: $650.00",
    "Natural hazard",
    [[178, "Per claim"], [310, "$4,750"], [65, "- special"], [445, "$9,999"]],
    [[65, "excess"]],
    "Methamphetamine",
    [[65, "contamination"], [310, "$2,450"], [188, "Per claim"]],
    [[65, "excess"]],
    [[45, "NHCover excess"], [445, "$4,999"]],
    "Optional benefits",
    [[445, "Description"], [340, "YES / NO"], [45, "Benefit"]],
    [[340, "YES"], [445, "NO"], [45, "Excess-free glass and"]], "bathroom fixtures",
    [[340, "NO"], [445, "YES"], [45, "Matching floor coverings"]],
    [[445, "YES"], [45, "Additional costs for heritage homes"]],
  ];
  return pages;
}

export function amiRemainingFieldsPdf(withOptions = true) {
  const pages = amiRemainingFieldsLayout();
  if (!withOptions) pages[3] = pages[3].slice(0, pages[3].indexOf("Optional benefits"));
  return syntheticPdf(pages);
}

export function amiDiagnosticEvidenceLayout(blank = false) {
  const pages = amiAcceptanceLayout();
  pages[0] = [
    ...pages[0].slice(0, 4),
    "This document is your amended Policy Schedule effective from 2 October 2026. See the schedule below.",
    "Period of Insurance",
    [[170, "From"], [360, "To"]],
    [[360, "17 April 2027"], [170, "17 April 2026"]],
    [[45, "Policy start"], [215, "17 April 2026"]],
    "Premium details", "Total adjusted premium: $0.00", "HOMAMD Issued at 3:45PM on 05/10/2026",
  ];
  pages[1] = [
    "Home Insurance Policy Schedule", "Policy details",
    [[213, "From 17 April 2026. Please check this date."], [45, "Policy start date"]],
    "Home details", [[45, "Who lives in the home?"], [240, "Owner lives in the home"]],
    "Cover level: Home Plus", "Home sum insured: $764,321.00", "Basis of settlement: Sum insured replacement",
  ];
  pages[3] = [
    "Home Insurance Policy Schedule", "Cover and excesses",
    [[445, "Description"], [310, "Amount (NZD)"], [45, "Cover and excess"]],
    [[45, "NHCover (excluding GST)"], ...(blank ? [] : [[310, "$300,000"] as const]), [445, "$199,000"]],
    "Standard excess: $650.00",
    [[310, "$5,000"], [45, "Non - NHI Act Property"]],
    [[62, "Natural Hazard"]], [[62, "Damage"]], [[62, "Excess"]],
    "Metham", [[310, "$2,500"], [62, "phetamine"]], [[62, "Contamination"]], [[62, "Excess"]],
    "Your home optional benefits",
    [[430, "Notes"], [305, "Added to Policy?"], [45, "Benefit"]],
    [[305, "YES"], [430, "NO"], [45, "Excess-free glass and"]], "bathroom fixtures",
    [[45, "Matching floor coverings"], ...(blank ? [] : [[305, "NO"] as const]), [430, "YES"]],
    [[430, "YES"], [305, "NO"], [45, "Additional costs for heritage homes"]],
  ];
  pages[4] = [
    "Home Insurance Policy Schedule", "General policy information", "Your home optional benefits",
    [[45, "Benefit"], [305, "Added to Policy?"]],
    [[45, "Lifestyle block fencing"], [305, "YES"]], [[45, "Matching floor coverings"], [305, "YES"]],
  ];
  return pages;
}

export function amiDiagnosticEvidencePdf(blank = false) {
  return syntheticPdf(amiDiagnosticEvidenceLayout(blank));
}

export function amiFinalExtractionLayout(blank = false) {
  const pages: (string | readonly (readonly [number, string, number?, number?])[])[][] = amiDiagnosticEvidenceLayout();
  pages[1] = [
    ...pages[1].slice(0, 4),
    [[445, "Notes"], [45, "Question"], [250, "Answer"]],
    [[45, "Who lives in the home?"], [445, "Tenanted"], ...(blank ? [] : [[250, "Owner lives in", 12, -8] as const])],
    ...(blank ? [] : [[[250, "the home"]] as const]),
    ...pages[1].slice(5),
  ];
  const benefits = pages[3].indexOf("Your home optional benefits");
  pages[3] = [
    ...pages[3].slice(0, 3),
    [[445, "$177,000"], ...(blank ? [] : [[300, "NZD $"], [358, "184,250"]] as const), [45, "NHCover (excluding GST)"]],
    "Standard excess: $650.00",
    [[45, "Non - NHI Act Property"], [445, "$7,100"], ...(blank ? [] : [[310, "NZ $4,325", 12, -8] as const])],
    [[62, "Natural Hazard Damage"]], [[62, "Excess"]],
    [[45, "Methamphetamine Contamination"], [445, "$1,900"]],
    [[62, "Excess"], ...(blank ? [] : [[310, "$2,675", 12, -6] as const])],
    [[45, "Special excess"], [310, "$825"], [445, "Independently stated"]],
    ...pages[3].slice(benefits),
  ];
  return pages;
}

export function amiFinalExtractionPdf(blank = false) {
  return syntheticPdf(amiFinalExtractionLayout(blank));
}

export function amiRemainingDiagnosticLayout(blank = false) {
  const pages = amiFinalExtractionLayout(blank);
  pages[1] = [
    ...pages[1].slice(0, 4),
    [[45, "Who lives in the home?"], [213, blank ? "Example: You live in the home." : "Answer: You live in the home."]],
    "Cover level: Home Plus", "Home sum insured: $764,321.00", "Basis of settlement: Sum insured replacement",
  ];
  const benefits = pages[3].indexOf("Your home optional benefits");
  pages[3] = [
    "Home Insurance Policy Schedule", "Your home excesses",
    [[45, "NHCover (excluding GST)"], [451, "$177,000"], ...(blank ? [] : [[307, "NZD $163,500"] as const])],
    [[45, "Standard excess"], [307, "$735"], [451, "Per event"]],
    [[45, "Voluntary excess"], [307, "$120"], [451, "Per event"]],
    [[45, "Non - NHI Act"], [451, "$7,100"], ...(blank ? [] : [[307, "$4,175", 12, -8] as const])],
    [[55, "Property"]], [[55, "Natural"]], [[55, "Hazard Damage"]], [[55, "Excess"]],
    [[45, "Metham"], [451, "$1,900"], ...(blank ? [] : [[307, "$2,725"] as const])],
    [[55, "phe"]], [[55, "tamine"]], [[55, "Contam"]], [[55, "ination"]], [[55, "Excess"]],
    [[45, "Special excess"], [307, "$825"]],
    ...pages[3].slice(benefits),
  ];
  return pages;
}

export function amiRemainingDiagnosticPdf(blank = false) {
  return syntheticPdf(amiRemainingDiagnosticLayout(blank));
}

export function amiDenseLayout(titleLike = false) {
  const pages = amiAcceptanceLayout();
  const excess = pages[3].findIndex((row) => row === "Standard excess: $650.00");
  pages[3].splice(excess + 1, 0, [[442, "$1,999"], [45, "NHCover excess"]]);
  const fragments = titleLike ? ["home", "insurance", "policy", "schedule"] : ["ref", "note", "item", "detail", "limit"];
  const width = titleLike ? 40 : 25;
  const step = titleLike ? 14 : 22;
  const fill = (rows: number) => Array.from({ length: rows }, (_, row) =>
    Array.from({ length: width }, (_, column) => [20 + column * step, fragments[(row + column) % fragments.length], 1] as const).reverse());
  return pages.map((page, index) => titleLike
    ? index === 2 ? [page[0], ...fill(16)] : page
    : [...page, ...fill(40 - page.length)]);
}

export function amiDenseLayoutPdf(titleLike = false) {
  return syntheticPdf(amiDenseLayout(titleLike));
}

export function amiImageOnlyFixture() {
  return syntheticPdf([[]], false, "q 400 0 0 600 45 90 cm\nBI /W 1 /H 1 /BPC 8 /CS /RGB /F /ASCIIHexDecode ID\nFFFFFF>\nEI\nQ");
}
