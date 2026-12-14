import type { CarPage } from "../../src/domain/insurance/car-certificate.ts";
import { syntheticPdf } from "./electricity-bills.ts";

type PdfRow = Parameters<typeof syntheticPdf>[0][number][number];

export const fictionalRegistration = "FICT47";
export const fictionalCarFilename = "fictional-car-certificate.pdf";

export function fictionalCarRows(): PdfRow[] {
  const rows: PdfRow[] = [
    "Your Car",
    "Insurance",
    [[45, "Certificate of"], [163, "Currency"]],
    "Certificate issue date: 11 October 2036",
    "Policy Details",
    [[310, "Comprehensive"], [45, "Cover level"]],
    [[45, "Cover effective"], [310, "14 October 2036"], [403, "12:00am"]],
    "Policy end 14 October 2037",
    "Vehicle details",
    "Vehicle year: 2032",
    [[45, "Vehicle"], [98, "make"], [310, "Rimu Motorworks"]],
    [[45, "Vehicle model"], [310, "Poto LX"]],
    [[45, "Registration"], [310, fictionalRegistration]],
    [[45, "Agreed Value"], [310, "NZD"], [345, "$24,870.50"]],
    [[45, "Interested party"], [310, "Fictional Rata Finance"]],
    "Notes",
    "Policy end: 30 October 2044",
    "Premium: $185.40",
    "Standard excess: $980.00",
  ];
  const footerY = 58 - (750 - rows.length * 16);
  rows.push([[45, "Page 1 of 1", 8, footerY], [206, "IAG New Zealand Limited", 8, footerY], [321, "(IAG)", 8, footerY],
    [455, "Certificate information", 8, footerY]]);
  return rows;
}

export function fictionalCarPdf(rows = fictionalCarRows()) {
  // The brand mark is artwork and contributes no selectable text.
  return syntheticPdf([rows], false, undefined, "0 0 0 rg 40 770 45 12 re f");
}

export function fictionalCarAgreedValueRows(sum: PdfRow = [[42, "Sum Insured:"], [300, "Agreed Value: $43,275"]]): PdfRow[] {
  const rows = fictionalCarRows();
  // Replace the details without shifting the original footer baseline.
  rows.splice(9, 3, [[42, "Vehicle description:"], [300, "2034 Demo Motors Meadow"]], [], []);
  rows[13] = sum;
  return rows;
}

export function fictionalCarCompositeFooterRows(): PdfRow[] {
  const rows = fictionalCarRows();
  // PDF stream order puts the footer first. Generic metadata shares its visual row.
  rows.pop();
  rows.unshift([
    [45, "Page 1 of 1 | Certificate information", 8, -692],
    [250, "IAG New Zealand", 8, -692],
    [330, "Limited (IAG)", 8, -692],
  ]);
  return rows;
}

export function fictionalCarLabelledRows(): PdfRow[] {
  const rows = fictionalCarRows();
  rows[4] = "Details of your policy";
  rows[8] = "Vehicle";
  rows[9] = "Vehicle description: 2032 Rimu Motorworks Poto LX";
  return rows;
}

export function fictionalCarLayout(rows = fictionalCarRows()): CarPage {
  return {
    bottom: 0, top: 792,
    items: rows.flatMap((line, index) => {
      const cells = typeof line === "string" ? [[45, line] as const] : line;
      return cells.map(([x, str, fontSize = 12, offset = 0]) => ({
        str, transform: [fontSize, 0, 0, fontSize, x, 750 - index * 16 + offset], width: str.length * fontSize * 0.49,
      }));
    }),
  };
}
