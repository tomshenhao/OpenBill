"use client";

import { useRef, useState } from "react";
import { messages, type Locale } from "@/i18n";
import { housePolicyPdfCopy } from "@/i18n/house-policy-pdf";
import { HousePolicyPdfReview } from "./house-policy-pdf-review";
import { HousePolicyReview } from "./house-policy-review";

export function HousePolicyWorkflow({ locale }: { locale: Locale }) {
  const [manual, setManual] = useState(false);
  const manualButton = useRef<HTMLButtonElement>(null);
  const t = messages[locale].houseInsurance;
  const reader = housePolicyPdfCopy[locale];
  const active = "button-primary";
  const inactive = "min-h-12 rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold text-green";

  return (
    <div className="mb-8">
      <div className="mb-4 flex flex-wrap gap-2 print:hidden" role="group" aria-label={t.entryMethod}>
        <button type="button" aria-pressed={!manual} className={manual ? inactive : active} onClick={() => setManual(false)}>{reader.upload}</button>
        <button ref={manualButton} type="button" aria-pressed={manual} className={manual ? active : inactive} onClick={() => setManual(true)}>{t.enterPolicy}</button>
      </div>
      {manual ? <HousePolicyReview locale={locale} /> : (
        <HousePolicyPdfReview locale={locale} onManual={() => {
          setManual(true);
          manualButton.current?.focus();
        }} />
      )}
    </div>
  );
}
