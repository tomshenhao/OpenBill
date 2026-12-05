export type Cell = { text: string; x: number; right: number };
export type Row = { y: number; cells: Cell[] };
export type LayoutTextItem = { str: string; transform: readonly number[]; width: number };

export function layoutExclusion(item: LayoutTextItem) {
  const { str, transform: [, b, c, , x, y], width } = item;
  if (!str.trim()) return "blank";
  if (![b, c, x, y, width].every(Number.isFinite)) return "invalid-geometry";
  if (b !== 0 || c !== 0) return "non-horizontal";
}

export function visualRows(items: readonly LayoutTextItem[], onRetainedRow?: (count: number) => void) {
  const positions = items.flatMap((item) => {
    if (layoutExclusion(item)) return [];
    const { str, transform: [, , , , x, y], width } = item;
    const value = str.trim().replace(/\s+/g, " ");
    return [{ text: value, x, y, right: x + width }];
  }).sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: Row[] = [];
  for (const { y, ...cell } of positions) {
    const row = rows.at(-1);
    if (row && Math.abs(row.y - y) <= 2) row.cells.push(cell);
    else rows.push({ y, cells: [cell] });
  }
  return rows.map(({ y, cells }) => {
    onRetainedRow?.(cells.length);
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
