import { readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { readEiep14aCsv } from "./adapters/eiep14a-csv.ts";
import { readLocalPricingSource } from "./local-pricing-source.ts";

export async function loadRetailerCsv(code: "TRUS" | "GBUG") {
  const directory = ".local-data/incoming";
  const files = (await readdir(directory)).filter((name) => new RegExp(`^${code}_E_ANY_PRCSCHD_202611_20261125_[\\da-f-]{36}\\.txt$`, "i").test(name));
  if (files.length !== 1) throw new Error("Expected exactly one supplied v1.0 snapshot in the ignored incoming directory");
  const bytes = await readLocalPricingSource(`${directory}/${files[0]}`);
  const parsed = readEiep14aCsv(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  const { snapshot } = parsed;
  const [retailer] = snapshot.retailers;
  const group = retailer.customergroups.filter((group) => group.customergroup?.toUpperCase() === "RESIDENTIAL");
  if (snapshot.filetype !== "PRCSCHD" || snapshot.utiltype !== "E" || snapshot.sender?.toUpperCase() !== code || snapshot.sentonbehalfof?.toUpperCase() !== code ||
    snapshot.retailers.length !== 1 || retailer.retailerid?.toUpperCase() !== code || retailer.traderid?.toUpperCase() !== code ||
    snapshot.filestatus !== (code === "TRUS" ? "I" : "R") || group.length !== 1) throw new Error("Unexpected local retailer snapshot identity or replacement status");
  // Replacement is kept as a separate GLOBUG candidate. There is no previous baseline to patch and no production write path.
  return { ...parsed, retailer, group: group[0], sha256: createHash("sha256").update(bytes).digest("hex") };
}
