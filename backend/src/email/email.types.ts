export type EmailTemplateName =
  | 'password-reset'
  | 'welcome'
  | 'access-request-approved'
  | 'document-shared'
  | 'document-pending-review'
  | 'test-email';

export type EmailTemplateVariables = {
  'password-reset': {
    appName: string;
    userName: string;
    resetUrl: string;
    expiresInMinutes: number;
  };
  welcome: {
    appName: string;
    userName: string;
    loginUrl: string;
  };
  'access-request-approved': {
    appName: string;
    userName: string;
    documentTitle: string;
    documentUrl: string;
  };
  'document-shared': {
    appName: string;
    userName: string;
    documentTitle: string;
    sharedByName: string;
    documentUrl: string;
  };
  'document-pending-review': {
    appName: string;
    reviewerName: string;
    documentTitle: string;
    uploadedByName: string;
    documentUrl: string;
  };
  'test-email': {
    appName: string;
    sentAt: string;
  };
};

export type RenderedEmailTemplate = {
  subject: string;
  html: string;
  text: string;
};

export type SendEmailInput<T extends EmailTemplateName = EmailTemplateName> = {
  to: string;
  template: T;
  variables: EmailTemplateVariables[T];
  subject?: string;
};

export type EmailProviderPreset =
  | 'CUSTOM_SMTP'
  | 'GMAIL'
  | 'DOMAIN_SMTP'
  | 'MAILJET_SMTP'
  | 'SENDGRID_SMTP'
  | 'AWS_SES_SMTP';

export type EmailConfig = {
  enabled: boolean;
  providerPreset: EmailProviderPreset;
  fromName: string;
  fromAddress: string;
  replyTo: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUsername: string;
  smtpPassword: string;
};
