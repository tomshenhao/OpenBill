export type ContentsClassificationGate =
  | "not-reached" | "no-visual-text" | "other-brand-heading" | "unsupported-document-heading"
  | "conflicting-insurance-category" | "conflicting-document-types" | "missing-contents-heading"
  | "missing-document-type-heading" | "conflicting-provider-disclosure"
  | "missing-ami-reference-and-specific-template" | "missing-iag-disclosure"
  | "conflicting-contents-products" | "classifier-exception" | "accepted";

export type ContentsClassificationTrace = {
  gate: ContentsClassificationGate;
  invoked: boolean;
  headingPage: number | null;
  headingNormalizationSucceeded: boolean;
  certificateHeadingDetected: boolean;
  renewalScheduleHeadingDetected: boolean;
  contentsHeadingDetected: boolean;
  amiReferenceDetected: boolean;
  iagDisclosureDetected: boolean;
  page1FooterTextIncluded: boolean;
  page1FooterIagPhraseDetected: boolean;
  page1FooterIagDisclosureDetected: boolean;
  page1FooterGeometryExcludedItems: number;
};
