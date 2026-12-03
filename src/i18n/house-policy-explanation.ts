import type { BenefitField } from "../domain/insurance/house-schedule.ts";

type ExplanationCopy = {
  important: string; incomplete: string; edit: string;
  glance: string; sumInsured: string; premium: string; excess: string; hazards: string; benefits: string;
  policyFact: string; general: string; needsVerification: string;
  rebuild: string; annual: string; adjustment: string;
  selected: string; unselected: string; unknown: string; manualBenefit: string; benefitWording: string;
  benefitPurpose: Record<BenefitField, string>;
  annualCheck: string; fieldCheck: string; benefitCheck: string;
  amiWording: string; amiWordingExample: string; amiHome: string; nhc: string;
};

export const housePolicyExplanationCopy: Record<"en" | "zh", ExplanationCopy> = {
  en: {
    important: "Important details to review",
    incomplete: "You can continue with details left unresolved.",
    edit: "Edit",
    glance: "Your insurance at a glance",
    sumInsured: "Understanding your home sum insured",
    premium: "Understanding your premium",
    excess: "Understanding your excess",
    hazards: "Understanding Natural Hazards Cover",
    benefits: "Understanding optional benefits",
    policyFact: "Policy fact",
    general: "General explanation",
    needsVerification: "Needs verification",
    rebuild: "The home sum insured is the amount listed for repairing or rebuilding the house after covered damage. It is based on rebuilding costs, which can differ from the sale price of the property or the value of the land. The full policy wording sets out which costs are covered and which limits apply.",
    annual: "Your annual premium is the cost of insurance for a year. Payment frequency tells you how often you pay.",
    adjustment: "A policy change partway through the year can change the amount you owe or lead to a refund. A premium shown for an amendment describes the change to your policy. Check the billing statement for what is due.",
    selected: "Selected on the schedule (YES).",
    unselected: "Not selected on the schedule (NO). Check the base policy for any cover that may still apply.",
    unknown: "The uploaded schedule does not establish whether this benefit is selected.",
    manualBenefit: "Selection entered during your review.",
    benefitWording: "Check the policy wording edition for eligible claims, conditions and limits for each benefit.",
    benefitPurpose: {
      excessFreeGlass: "This can waive the excess for certain claims involving broken glass or bathroom fixtures. The wording sets out when the waiver applies.",
      matchingFloor: "This can help pay to replace fitted flooring in other areas when flooring damaged in an accepted claim cannot be matched. Check which areas and costs qualify.",
      heritage: "This can help with extra repair or rebuilding costs required by heritage rules. Check the requirements for the property and the work.",
      lifestyleFencing: "This can help pay to repair or replace eligible lifestyle block fencing. Check which fences, types of damage and limits are covered.",
    },
    annualCheck: "Check the annual premium on a renewal notice or premium statement for this policy period.",
    fieldCheck: "Check these details against the schedule or ask the insurer",
    benefitCheck: "Check whether these optional benefits are selected",
    amiWording: "AMI policy documents by edition",
    amiWordingExample: "Reference example: AMI Home Plus wording (AMI1713/1 08/24)",
    amiHome: "AMI guide to home sum insured",
    nhc: "Natural Hazards Commission Toka Tū Ake guide to NHCover",
  },
  zh: {
    important: "需要重点核对的事项",
    incomplete: "有些事项尚未确认时，你仍可继续查看解读。",
    edit: "编辑",
    glance: "你的保险一览",
    sumInsured: "了解你的房屋保额",
    premium: "了解你的保费",
    excess: "了解你的自付额",
    hazards: "了解自然灾害保障",
    benefits: "了解可选保障",
    policyFact: "保单明细",
    general: "一般说明",
    needsVerification: "需要核实",
    rebuild: "房屋保额是保单列明的、用于维修或重建受保房屋的金额。它以重建费用为基础，可能与房屋售价或土地价值不同。完整保单条款规定承保哪些费用，以及适用哪些限额。",
    annual: "年度保费是一年的保险费用。付款频率说明你多久支付一次。",
    adjustment: "在保险期间内更改保单，可能改变应付金额，也可能产生退款。修订文件中的保费金额反映这次变更。请以缴费账单核对实际应付款。",
    selected: "明细表显示已选购（YES）。",
    unselected: "明细表显示未选购（NO）。请查阅基本保单，了解是否仍有相关保障。",
    unknown: "无法从上传的明细表确认你是否选购了这项保障。",
    manualBenefit: "此项选择由你在核对时填写。",
    benefitWording: "请查阅适用版本的保单条款，核对各项保障适用的理赔范围、条件和限额。",
    benefitPurpose: {
      excessFreeGlass: "某些玻璃或卫浴固定装置破损索赔可能免收自付额。具体适用情形以保单条款为准。",
      matchingFloor: "获批理赔涉及受损的固定地面铺装且找不到匹配材料时，这项保障可能分担更换其他区域铺装的费用。请核对适用区域和费用。",
      heritage: "这项保障可能分担因历史建筑保护要求而增加的维修或重建费用。请核对对房屋和施工的要求。",
      lifestyleFencing: "这项保障可能分担小型农居合资格围栏的维修或更换费用。请核对适用围栏、损坏类型和限额。",
    },
    annualCheck: "请用本保险期间的续保通知或保费账单核对年度保费。",
    fieldCheck: "请对照明细表或向保险公司核对以下事项",
    benefitCheck: "请核对是否选购以下可选保障",
    amiWording: "按版本查阅 AMI 保单条款",
    amiWordingExample: "参考示例：AMI Home Plus 保单条款（AMI1713/1 08/24）",
    amiHome: "AMI 房屋保额指南",
    nhc: "新西兰自然灾害委员会 Toka Tū Ake 的 NHCover 指南",
  },
};
