import type { ScheduleField, ScheduleRead } from "./house-schedule";
import type { PolicyField } from "./policy-reader";

const expected = {
  startDate: "date", amendmentDate: "date", occupancy: "text", naturalHazards: "amount",
  nonNhiExcess: "amount", methExcess: "amount", heritage: "yes-no", excessFreeGlass: "yes-no",
  lifestyleFencing: "yes-no", matchingFloor: "yes-no",
} as const satisfies Partial<Record<ScheduleField, string>>;

type DiagnosticField = keyof typeof expected;
type ValueType = typeof expected[DiagnosticField];
type Reason = "accepted" | "format-rejected" | "selection-context-missing" | "outside-value-column" |
  "no-candidate" | "amount-column-unconfirmed" | "section-excluded" | "label-suffix-excluded" | "inline-value-rejected";
export type CandidatePosition = { rowOffset: number; horizontalOffset: number };
type Sample = { type?: ValueType; position?: CandidatePosition; reason: Reason };
type FieldPage = {
  page: number; rawLabel: boolean; layoutLabel: boolean; labelDetected: boolean;
  candidateCount: number; reasons: Partial<Record<Reason, number>>; samples: Sample[];
};
type PageCounts = { page: number; textItems: number; retainedItems: number | null; visualRows: number | null; rawProbeLimited: boolean };

export type HouseScheduleDiagnostics = {
  pages: PageCounts[];
  fields: { field: DiagnosticField; type: ValueType; status: PolicyField<string>["status"] | "not-evaluated"; pages: FieldPage[] }[];
};

export type ScheduleProbe = {
  fields: readonly DiagnosticField[];
  page: (counts: PageCounts) => void;
  rawLabel: (field: DiagnosticField, page: number) => void;
  label: (field: ScheduleField, page: number, eligible: boolean) => void;
  candidate: (field: ScheduleField, page: number, reason: Reason, shape?: ValueType, position?: CandidatePosition) => void;
};

export function createScheduleDiagnostics() {
  const fields = Object.keys(expected) as DiagnosticField[];
  const pages: PageCounts[] = [];
  const entries = new Map<DiagnosticField, Map<number, FieldPage>>(fields.map((field) => [field, new Map()]));
  function entry(field: ScheduleField, page: number) {
    const rows = entries.get(field as DiagnosticField);
    if (!rows) return;
    const current = rows.get(page) ?? {
      page, rawLabel: false, layoutLabel: false, labelDetected: false, candidateCount: 0, reasons: {}, samples: [],
    } satisfies FieldPage;
    rows.set(page, current);
    return current as FieldPage;
  }
  const probe: ScheduleProbe = {
    fields,
    page(counts) { pages.push(counts); },
    rawLabel(field, page) { entry(field, page)!.rawLabel = true; },
    label(field, page, eligible) {
      const current = entry(field, page);
      if (!current) return;
      current.layoutLabel = true;
      current.labelDetected ||= eligible;
    },
    candidate(field, page, reason, type, position) {
      const current = entry(field, page);
      if (!current) return;
      if (type) current.candidateCount++;
      current.reasons[reason] = (current.reasons[reason] ?? 0) + 1;
      const sample = { type, position, reason };
      if (current.samples.length < 12 && !current.samples.some((previous) => previous.reason === reason && previous.type === type &&
        previous.position?.rowOffset === position?.rowOffset && previous.position?.horizontalOffset === position?.horizontalOffset)) {
        current.samples.push(sample);
      }
    },
  };
  return {
    probe,
    report(result: ScheduleRead | null): HouseScheduleDiagnostics {
      return { pages, fields: fields.map((field) => ({
        field, type: expected[field], status: result && "schedule" in result ? result.schedule.fields[field].status : "not-evaluated",
        pages: [...entries.get(field)!.values()],
      })) };
    },
  };
}
