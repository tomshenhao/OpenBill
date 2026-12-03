import { insuranceModules, insuranceRoutes } from "@/config/insurance";
import { messages, type Locale } from "@/i18n";
import { HousePolicyWorkflow } from "./house-policy-workflow";
import { Icon } from "./icon";
import { InsuranceGuideContent } from "./insurance-pages";

export function HouseInsurancePage({ locale }: { locale: Locale }) {
  const { insurance } = messages[locale];
  return (
    <main id="main" tabIndex={-1} className="page-width pb-12">
      <div className="home-hero">
        <a href={insuranceRoutes[locale]} className="text-action mb-3">
          <Icon name="arrow" className="size-4 rotate-180" />{insurance.back}
        </a>
        <h1 className="hero-title">{insurance.modules.house.title}</h1>
        <p className="mt-4 max-w-2xl text-lg leading-7 text-muted">{insurance.modules.house.summary}</p>
      </div>
      <HousePolicyWorkflow locale={locale} />
      <InsuranceGuideContent locale={locale} guide={insuranceModules[0]} />
    </main>
  );
}
