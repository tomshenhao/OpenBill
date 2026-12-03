import type { InsuranceModuleId } from "../../config/insurance.ts";

export type ProviderDistribution = { source: string } & (
  | { kind: "direct" | "broker" | "adviser" }
  | { kind: "administrator" | "issuerManager"; name: string }
);

export type ProviderOffering = {
  insurer: string;
  relationship: "insurerBrand" | "businessDivision" | "thirdParty";
  categories: readonly InsuranceModuleId[];
  sources: { products: string; insurer: string };
  distribution?: ProviderDistribution;
};

export type InsuranceProvider = {
  id: string;
  brand: string;
  website: string;
  checkedOn: string;
  offerings: readonly ProviderOffering[];
};

export function filterProviders(
  providers: readonly InsuranceProvider[],
  query: string,
  category: InsuranceModuleId | "",
) {
  const words = query.normalize("NFKC").toLowerCase().trim().split(/\s+/);
  return providers.filter(({ brand, offerings }) => offerings.some(({ insurer, categories }) => {
    const names = `${brand} ${insurer}`.normalize("NFKC").toLowerCase();
    return (!category || categories.includes(category)) && words.every((word) => names.includes(word));
  }));
}
