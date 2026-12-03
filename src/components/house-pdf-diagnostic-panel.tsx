"use client";

import type { HouseScheduleDiagnostics } from "@/domain/insurance/house-schedule-diagnostics";
import type { ScheduleField } from "@/domain/insurance/house-schedule";
import { housePdfDiagnosticCopy } from "@/i18n/house-pdf-diagnostics";
import type { Locale } from "@/i18n";

export default function HousePdfDiagnosticPanel({ locale, enabled, onEnable, report, visible }: {
  locale: Locale; enabled: boolean; onEnable: (enabled: boolean) => void;
  report: HouseScheduleDiagnostics | null; visible: (field: ScheduleField) => boolean;
}) {
  const t = housePdfDiagnosticCopy[locale];
  const yesNo = (value: boolean) => value ? t.yes : t.no;
  const exportReport = report && { ...report, fields: report.fields.map((field) => ({ ...field, visibleWhenConfirmed: visible(field.field) })) };
  return <details className="analysis-disclosure mt-4" open={enabled}>
    <summary>{t.title}</summary>
    <label className="mt-3 flex items-start gap-2"><input type="checkbox" checked={enabled}
      onChange={(event) => onEnable(event.target.checked)} />{t.enable}</label>
    <p className="mt-2 text-sm text-muted">{t.privacy}</p>
    {!exportReport ? <p className="mt-2 text-sm">{t.none}</p> : <>
      <ul className="mt-3 list-disc pl-5 text-sm">
        {exportReport.pages.map((page) => <li key={page.page}>
          {t.page} {page.page} · {t.item} {page.textItems} · {t.kept} {page.retainedItems ?? "—"} · {t.rows} {page.visualRows ?? "—"}
          {page.rawProbeLimited && ` · ${t.limited}`}
        </li>)}
      </ul>
      <ul className="mt-3 space-y-2">
        {exportReport.fields.map(({ field, type, status, pages, visibleWhenConfirmed }) => <li key={field}>
          <details className="analysis-disclosure">
            <summary><code>{field}</code> · {type} · {status}</summary>
            <p className="text-sm">{t.visible} · {yesNo(visibleWhenConfirmed)}</p>
            {!pages.length && <p className="text-sm">{t.noPage} · {t.label} {t.no} · {t.attempts} 0</p>}
            {pages.map(({ page, rawLabel, layoutLabel, labelDetected, candidateCount, reasons, samples }) => <div className="mt-2 text-sm" key={page}>
              <p>{t.page} {page} · {t.label} {yesNo(labelDetected)} · {t.attempts} {candidateCount}</p>
              <p>{t.raw} {yesNo(rawLabel)} · {t.layout} {yesNo(layoutLabel)}</p>
              <ul className="list-disc pl-5">{Object.entries(reasons).map(([reason, count]) => <li key={reason}>{reason} · {count}</li>)}</ul>
              <ul className="mt-1 list-disc pl-5">{samples.filter(({ position }) => position).map(({ type, position, reason }, index) => <li key={index}>
                {type} · {reason} · {position!.rowOffset === 0 ? t.same : `${t.nearby} ${position!.rowOffset}`} · {t.offset} {position!.horizontalOffset}
              </li>)}</ul>
            </div>)}
          </details>
        </li>)}
      </ul>
      <details className="analysis-disclosure mt-3">
        <summary>{t.export}</summary>
        <textarea className="analysis-input w-full font-mono text-xs" rows={8} readOnly aria-label={t.export}
          value={JSON.stringify(exportReport, null, 2)} />
      </details>
    </>}
  </details>;
}
