export interface FieldCopy {
  readonly label: string;
  readonly placeholder: string;
  /** Pre-rendered icon SVG. */
  readonly iconHtml: string;
}

export interface UnderConstructionCopy {
  readonly enabled: boolean;
  readonly title: string;
  readonly message: string;
  readonly mailLabel: string;
}

export interface ContactModalProps {
  readonly titlebarLabel: string;
  readonly closeAriaLabel: string;
  readonly heading: string;
  readonly fields: { readonly name: FieldCopy; readonly email: FieldCopy; readonly project: FieldCopy };
  readonly footerNote: string;
  readonly errorNote: string;
  readonly submitLabel: string;
  readonly submittingLabel: string;
  readonly success: { readonly heading: string; readonly message: string; readonly closeLabel: string };
  readonly honeypotLabel: string;
  readonly turnstileSiteKey: string;
  readonly turnstileScriptUrl: string;
  readonly contactEndpoint: string;
  readonly resetMs: number;
  readonly errorEnterMs: number;
  readonly errorLeaveMs: number;
  readonly underConstruction: UnderConstructionCopy;
  readonly email: string;
  readonly closeIconHtml: string;
  readonly mailIconHtml: string;
  readonly arrowIconHtml: string;
  readonly wrenchIconHtml: string;
}
