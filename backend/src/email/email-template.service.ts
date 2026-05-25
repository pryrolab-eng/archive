import { Injectable } from '@nestjs/common';
import {
  EmailTemplateName,
  EmailTemplateVariables,
  RenderedEmailTemplate,
} from './email.types';

@Injectable()
export class EmailTemplateService {
  render<T extends EmailTemplateName>(
    template: T,
    variables: EmailTemplateVariables[T],
  ): RenderedEmailTemplate {
    switch (template) {
      case 'password-reset':
        return this.passwordReset(
          variables as EmailTemplateVariables['password-reset'],
        );
      case 'welcome':
        return this.welcome(variables as EmailTemplateVariables['welcome']);
      case 'access-request-approved':
        return this.accessRequestApproved(
          variables as EmailTemplateVariables['access-request-approved'],
        );
      case 'document-shared':
        return this.documentShared(
          variables as EmailTemplateVariables['document-shared'],
        );
      case 'document-pending-review':
        return this.documentPendingReview(
          variables as EmailTemplateVariables['document-pending-review'],
        );
      case 'test-email':
        return this.testEmail(
          variables as EmailTemplateVariables['test-email'],
        );
    }
  }

  private passwordReset(
    variables: EmailTemplateVariables['password-reset'],
  ): RenderedEmailTemplate {
    const subject = `Reset your ${variables.appName} password`;
    return this.layout({
      subject,
      title: 'Reset your password',
      intro: `Hello ${variables.userName},`,
      body: `We received a request to reset your ${variables.appName} password. This link expires in ${variables.expiresInMinutes} minutes.`,
      actionLabel: 'Reset password',
      actionUrl: variables.resetUrl,
      footer: 'If you did not request this, you can safely ignore this email.',
    });
  }

  private welcome(
    variables: EmailTemplateVariables['welcome'],
  ): RenderedEmailTemplate {
    const subject = `Welcome to ${variables.appName}`;
    return this.layout({
      subject,
      title: 'Welcome',
      intro: `Hello ${variables.userName},`,
      body: `Your ${variables.appName} account is ready.`,
      actionLabel: 'Open archive',
      actionUrl: variables.loginUrl,
      footer:
        'Keep your credentials private and enable two-factor authentication when possible.',
    });
  }

  private accessRequestApproved(
    variables: EmailTemplateVariables['access-request-approved'],
  ): RenderedEmailTemplate {
    const subject = `Access approved: ${variables.documentTitle}`;
    return this.layout({
      subject,
      title: 'Access request approved',
      intro: `Hello ${variables.userName},`,
      body: `Your request to access "${variables.documentTitle}" has been approved.`,
      actionLabel: 'View document',
      actionUrl: variables.documentUrl,
      footer: `This notification was sent by ${variables.appName}.`,
    });
  }

  private documentShared(
    variables: EmailTemplateVariables['document-shared'],
  ): RenderedEmailTemplate {
    const subject = `${variables.sharedByName} shared a document`;
    return this.layout({
      subject,
      title: 'Document shared with you',
      intro: `Hello ${variables.userName},`,
      body: `${variables.sharedByName} shared "${variables.documentTitle}" with you.`,
      actionLabel: 'Open document',
      actionUrl: variables.documentUrl,
      footer: `This link may be revoked by the document owner.`,
    });
  }

  private documentPendingReview(
    variables: EmailTemplateVariables['document-pending-review'],
  ): RenderedEmailTemplate {
    const subject = `Review needed: ${variables.documentTitle}`;
    return this.layout({
      subject,
      title: 'Document pending review',
      intro: `Hello ${variables.reviewerName},`,
      body: `${variables.uploadedByName} uploaded "${variables.documentTitle}" and it is waiting for review.`,
      actionLabel: 'Review document',
      actionUrl: variables.documentUrl,
      footer: `This notification was sent by ${variables.appName}.`,
    });
  }

  private testEmail(
    variables: EmailTemplateVariables['test-email'],
  ): RenderedEmailTemplate {
    const subject = `${variables.appName} email test`;
    const sentAt = this.formatDateTime(variables.sentAt);
    return this.layout({
      subject,
      title: 'Email delivery is working',
      intro: 'Hello,',
      body: `This is a test email from ${variables.appName}. It was sent on ${sentAt}.`,
      footer: 'Your SMTP settings are able to send mail.',
    });
  }

  private layout(input: {
    subject: string;
    title: string;
    intro: string;
    body: string;
    actionLabel?: string;
    actionUrl?: string;
    footer: string;
  }): RenderedEmailTemplate {
    const actionText =
      input.actionLabel && input.actionUrl
        ? `${input.actionLabel}: ${input.actionUrl}`
        : '';
    const text = [
      input.title,
      '',
      input.intro,
      input.body,
      actionText,
      '',
      input.footer,
    ]
      .filter(Boolean)
      .join('\n');

    const html = `
<!doctype html>
<html>
  <body style="margin:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f4f5;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #e4e4e7;">
            <tr>
              <td style="padding:28px 32px 8px 32px;">
                <div style="font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#0060c4;">Ubumwe Archive</div>
                <h1 style="margin:14px 0 0 0;font-size:24px;line-height:1.25;color:#18181b;">${this.escapeHtml(input.title)}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:8px 32px 24px 32px;font-size:15px;line-height:1.6;color:#3f3f46;">
                <p style="margin:0 0 12px 0;">${this.escapeHtml(input.intro)}</p>
                <p style="margin:0 0 20px 0;">${this.escapeHtml(input.body)}</p>
                ${
                  input.actionLabel && input.actionUrl
                    ? `<p style="margin:24px 0;"><a href="${this.escapeAttribute(input.actionUrl)}" style="display:inline-block;background:#0060c4;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:4px;">${this.escapeHtml(input.actionLabel)}</a></p>
                <p style="margin:0;color:#71717a;font-size:12px;word-break:break-all;">${this.escapeHtml(input.actionUrl)}</p>`
                    : ''
                }
              </td>
            </tr>
            <tr>
              <td style="padding:18px 32px;border-top:1px solid #e4e4e7;color:#71717a;font-size:12px;line-height:1.5;">
                ${this.escapeHtml(input.footer)}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

    return { subject: input.subject, html, text };
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  private escapeAttribute(value: string): string {
    return this.escapeHtml(value).replace(/`/g, '&#096;');
  }

  private formatDateTime(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;

    return new Intl.DateTimeFormat('en', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(date);
  }
}
