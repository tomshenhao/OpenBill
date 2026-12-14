import type { Row } from "./pdf-layout.ts";

const iagCompany = "IAG New Zealand Limited";
const iagAbbreviation = "\\(\\s*IAG\\s*\\)";
const iagName = `${iagCompany}(?:\\s*${iagAbbreviation})?`;
const legalInsurerPrefix = "^(?:(?:legal insurer|insurer)\\s*:?\\s*|AMI Insurance(?: \\(AMI\\))? is a business division of |(?:(?:this |your )?(?:policy|insurance|cover) is )?(?:underwritten|insured|issued) by )?";
export const legalInsurerLine = new RegExp(`${legalInsurerPrefix}${iagName}(?:\\.|$)`, "i");
export const legalInsurerEvidence = new RegExp(`${legalInsurerPrefix}${iagCompany}\\b`, "i");
const labelledIagEntityCell = new RegExp(`${legalInsurerPrefix}${iagCompany}\\s*${iagAbbreviation}\\.?$`, "i");
const iagAbbreviationCell = new RegExp(`^${iagAbbreviation}\\.?$`, "i");
const pageNumber = "page \\d+(?:\\s+(?:of|/)\\s+\\d+)?";
const footerPageNumber = new RegExp(`^${pageNumber}$`, "i");
const footerEntityWithPageNumber = new RegExp(
  `^(?:${pageNumber}\\s*\\|\\s*${iagCompany}\\s*${iagAbbreviation}|${iagCompany}\\s*${iagAbbreviation}\\s*\\|\\s*${pageNumber})$`, "i",
);
const precedingClause = /\b(?:about|and|by|for|from|mentions?|of|or|see|with)\s*[:–—]?$/i;
const followingClause = /^(?:[,;]|(?:and|for|is|may|or|was|were|who)\b)/i;

export function classificationText(text: string) {
  return text.normalize("NFKC").replace(/[\u00AD\u200B\uFEFF]/g, "").replace(/\s+/g, " ").trim().replace(/:\s*$/, "");
}

export function hasIagDisclosure(row: Row, rowPattern: RegExp) {
  const text = classificationText(row.cells.map((cell) => cell.text).join(" "));
  if (!/\bIAG New Zealand Limited\b/i.test(text)) return false;
  if (rowPattern.test(text) || footerEntityWithPageNumber.test(text)) return true;
  const cells = row.cells.map((cell) => ({ ...cell, text: classificationText(cell.text) }));
  for (const [index, cell] of cells.entries()) {
    const previous = cells[index - 1];
    const next = cells[index + 1];
    const splitAbbreviation = !!next && iagAbbreviationCell.test(next.text);
    const entity = splitAbbreviation ? cell.text + " " + next.text : cell.text;
    if (!labelledIagEntityCell.test(entity)) continue;
    const last = splitAbbreviation ? next : cell;
    const following = cells[index + (splitAbbreviation ? 2 : 1)];
    // Keep separated footer columns independent without accepting an IAG reference in a sentence.
    if (previous && !footerPageNumber.test(previous.text) &&
      (cell.x - previous.right < 24 || precedingClause.test(previous.text))) continue;
    if (following && !footerPageNumber.test(following.text) &&
      (following.x - last.right < 24 || followingClause.test(following.text))) continue;
    return true;
  }
  return false;
}
