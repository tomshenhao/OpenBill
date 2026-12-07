import { parseLocalEiep14aCsvRecords } from "./eiep14a.ts";

export function readCsvRows(text: string) {
  const rows: string[][] = [];
  let row: string[] = [], value = "", quoted = false, closed = false;
  const field = () => { row.push(value); value = ""; closed = false; };
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') value += char;
      else if (text[i + 1] === '"') { value += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (char === ",") field();
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      field(); rows.push(row); row = [];
    } else if (!closed && char !== '"') value += char;
    else if (!closed && !value) quoted = true;
    else throw new Error(`Malformed CSV quoting at record ${rows.length + 1}`);
  }
  if (quoted) throw new Error("Unclosed CSV quoted field");
  if (row.length || value || closed) { field(); rows.push(row); }
  return rows;
}

const list = (value: string) => value?.trim().split(/\s+/).filter(Boolean) ?? [];
const nullable = (value: string) => value || null;
const number = (value: string) => /^-?\d+(?:\.\d{1,6}0*)?$/.test(value ?? "") ? Number(value) : NaN;
const widths: Record<string, number> = { HDR: 12, RETAILER: 4, ATTRIBUTE: 7, SCHEDULE: 7, TARIFFTYPE: 9, TARIFFREGION: 3, NETWORK: 5, CUSTOMER: 3, PLAN: 8, TARIFF: 6 };
type CsvPlan = { planid: string; description: string; startdate: string | null; enddate: string | null; closedate: string | null; lowfixedcharge: string; attributeids: string[]; tariffs: unknown[] };
type CsvCustomer = { customergroup: string | null; attributeids: string[]; plans: CsvPlan[] };
type CsvRegion = { tariffregionid: string; description: string | null; networks: unknown[] };
type CsvRetailer = { traderid: string | null; retailerid: string | null; retailerbrandname: string; attributes: unknown[]; schedules: unknown[]; tarifftypes: unknown[]; tariffregions: CsvRegion[]; customergroups: CsvCustomer[] };

export function readEiep14aCsv(text: string) {
  const rows = readCsvRows(text);
  const [header, ...details] = rows;
  if (!header || header[0]?.toUpperCase() !== "HDR" || header.length < 12 || header.slice(12).some(Boolean) ||
    !/^1\.0{1,3}$/.test(header[2]) || !/^\d+$/.test(header[9]) || Number(header[9]) !== rows.length) throw new Error("Invalid EIEP14A v1.0 CSV header or record count");
  const retailers: CsvRetailer[] = [];
  const count: Record<string, number> = {};
  let retailer: CsvRetailer | undefined, region: CsvRegion | undefined, customer: CsvCustomer | undefined, plan: CsvPlan | undefined;
  for (const [index, row] of details.entries()) {
    const [raw, a, b, c, d, e, f, g, h] = Array.from({length: 12}, (_, i) => row[i] ?? "");
    const kind = raw.toUpperCase();
    const width = Object.hasOwn(widths, kind) ? widths[kind] : 0;
    const invalid = () => new Error(`Invalid CSV record ${index + 2} (${width ? kind : "unknown type"})`);
    if (!width || kind === "HDR" || row.slice(width).some(Boolean)) throw invalid();
    count[kind] = (count[kind] ?? 0) + 1;
    if (kind === "RETAILER") {
      retailer = { traderid: nullable(a), retailerid: nullable(b), retailerbrandname: c, attributes: [], schedules: [], tarifftypes: [], tariffregions: [], customergroups: [] };
      retailers.push(retailer); region = undefined; customer = undefined; plan = undefined;
      continue;
    }
    if (!retailer) throw invalid();
    if (kind !== "NETWORK" && kind !== "TARIFFREGION") region = undefined;
    if (!["TARIFF", "PLAN"].includes(kind)) plan = undefined;
    if (!["TARIFF", "PLAN", "CUSTOMER"].includes(kind)) customer = undefined;
    switch (kind) {
      case "ATTRIBUTE": retailer.attributes.push({ attributeid: a, attribute: nullable(b), datevalue: nullable(c), numvalue: d ? number(d) : null, textvalue: nullable(e), description: nullable(f) }); break;
      case "SCHEDULE": retailer.schedules.push({ scheduleid: a, daylightsavings: nullable(b), starttime: nullable(c), endtime: nullable(d), daytype: nullable(e), month: nullable(f) }); break;
      case "TARIFFTYPE": {
        const pairs: [string, number][] = [], unresolvedrcc: string[] = [];
        for (const token of list(f)) {
          const match = /^([A-Za-z0-9]+)-(\d{1,2})$/.exec(token);
          if (match) pairs.push([match[1], Number(match[2])]);
          else if (/^[A-Za-z0-9]+$/.test(token)) unresolvedrcc.push(token);
          else throw invalid();
        }
        retailer.tarifftypes.push({ tarifftypeid: a, description: b, fixedvariable: c, unit: nullable(d), flowdirection: nullable(e),
          "rcc-poa": pairs, unresolvedrcc, scheduleids: list(g), attributeids: list(h) });
        break;
      }
      case "TARIFFREGION": region = { tariffregionid: a, description: nullable(b), networks: [] }; retailer.tariffregions.push(region); break;
      case "NETWORK": if (!region) throw invalid(); region.networks.push({ network: nullable(a), nsp: list(b), distributorpricecategory: list(c), distributorlosscategory: list(d) }); break;
      case "CUSTOMER": customer = { customergroup: nullable(a), attributeids: list(b), plans: [] }; retailer.customergroups.push(customer); break;
      case "PLAN": if (!customer) throw invalid(); plan = { planid: a, description: b, startdate: nullable(c), enddate: nullable(d), closedate: nullable(e), lowfixedcharge: f, attributeids: list(g), tariffs: [] }; customer.plans.push(plan); break;
      case "TARIFF": if (!plan) throw invalid(); plan.tariffs.push({ tariff: nullable(a), tariffregionid: nullable(b), tarifftypeid: c, rate: number(d), attributeids: list(e) }); break;
    }
  }
  const snapshot = parseLocalEiep14aCsvRecords({ filetype: header[1], version: 1, sender: header[3], sentonbehalfof: nullable(header[4]), recipient: header[5], rundatetime: header[6], extractdatetime: nullable(header[7]), uniquifier: header[8], utiltype: header[10], filestatus: header[11], retailers });
  if (!snapshot.rundatetime || (snapshot.extractdatetime && Date.parse(snapshot.extractdatetime) > Date.parse(snapshot.rundatetime))) throw new Error("CSV extract timestamp follows the run timestamp");
  return { snapshot, count, records: rows.length };
}
