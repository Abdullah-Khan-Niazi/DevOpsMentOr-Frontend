/** F8 §05 admin email-template contracts (OPS-35..37, SCR-F8-13). */

export interface EmailTemplateDto {
  templateId: number;
  templateKey: string;
  name: string;
  subject: string;
  bodyHtml: string;
  bodyText: string | null;
  placeholders: string[] | null;
  isActive: boolean;
  updatedAt: string;
  /** Sign-up, reset and invitation mail: cannot be switched off. */
  critical: boolean;
  /** Placeholders the HTML body must keep. */
  requiredPlaceholders: string[];
  /** What causes the email to be sent. */
  trigger: string | null;
}

export interface EmailTemplateTestSendDto {
  templateId: number;
  sentTo: string;
  delivered: boolean;
}

export interface EmailTemplatePreviewDto {
  templateId: number;
  subject: string;
  bodyHtml: string;
  bodyText: string | null;
}

export interface UpdateEmailTemplatePayload {
  subject?: string;
  bodyHtml?: string;
  bodyText?: string | null;
  isActive?: boolean;
}

/** Unsaved editor content rendered by the live preview. */
export interface EmailTemplateDraft {
  subject?: string;
  bodyHtml?: string;
  bodyText?: string | null;
}
