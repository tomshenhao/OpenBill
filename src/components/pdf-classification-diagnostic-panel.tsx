"use client";

export default function PdfClassificationDiagnosticPanel({ copy, revision, enabled, onEnable, report }: {
  copy: { title: string; expected: string; enable: string; help: string; report: string };
  revision: string;
  enabled: boolean;
  onEnable: (enabled: boolean) => void;
  report: object | null;
}) {
  return <details className="analysis-disclosure mt-4">
    <summary>{copy.title}</summary>
    <p className="mt-2 text-xs text-muted">{copy.expected} · <code>{revision}</code></p>
    <label className="mt-3 flex items-start gap-2">
      <input type="checkbox" checked={enabled} onChange={(event) => onEnable(event.target.checked)} />
      {copy.enable}
    </label>
    <p className="mt-2 text-sm text-muted">{copy.help}</p>
    {report && <textarea className="analysis-input mt-2 w-full font-mono text-xs" rows={16} readOnly
      aria-label={copy.report} value={JSON.stringify(report, null, 2)} />}
  </details>;
}
