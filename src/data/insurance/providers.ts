import { z } from "zod";
import records from "../../../data/insurance/providers.json" with { type: "json" };
import { insuranceModules } from "../../config/insurance.ts";
import type { InsuranceProvider } from "../../domain/insurance/directory.ts";
import { idSchema, officialUrlSchema } from "../../domain/provenance.ts";

const name = z.string().trim().min(1);
const offering = z.strictObject({
  insurer: name,
  relationship: z.enum(["insurerBrand", "businessDivision", "thirdParty"]),
  categories: z.array(z.enum(insuranceModules.map(({ id }) => id))).min(1),
  sources: z.strictObject({ products: officialUrlSchema, insurer: officialUrlSchema }),
  distribution: z.union([
    z.strictObject({ kind: z.enum(["direct", "broker", "adviser"]), source: officialUrlSchema }),
    z.strictObject({ kind: z.enum(["administrator", "issuerManager"]), name, source: officialUrlSchema }),
  ]).optional(),
});

const provider = z.strictObject({
  id: idSchema,
  brand: name,
  website: officialUrlSchema,
  checkedOn: z.iso.date(),
  offerings: z.array(offering).min(1),
});

export const insuranceProviders: readonly InsuranceProvider[] = z.array(provider).parse(records)
  .sort((a, b) => a.brand.localeCompare(b.brand, "en-NZ"));
