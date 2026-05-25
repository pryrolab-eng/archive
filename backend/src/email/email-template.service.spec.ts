import { EmailTemplateService } from './email-template.service';
import { EmailTemplateName, EmailTemplateVariables } from './email.types';

describe('EmailTemplateService', () => {
  const service = new EmailTemplateService();

  const cases: Array<{
    template: EmailTemplateName;
    variables: EmailTemplateVariables[EmailTemplateName];
  }> = [
    {
      template: 'password-reset',
      variables: {
        appName: 'Ubumwe Archive',
        userName: 'Alice',
        resetUrl: 'https://example.test/reset',
        expiresInMinutes: 30,
      },
    },
    {
      template: 'welcome',
      variables: {
        appName: 'Ubumwe Archive',
        userName: 'Alice',
        loginUrl: 'https://example.test/login',
      },
    },
    {
      template: 'access-request-approved',
      variables: {
        appName: 'Ubumwe Archive',
        userName: 'Alice',
        documentTitle: 'Budget.pdf',
        documentUrl: 'https://example.test/documents/1',
      },
    },
    {
      template: 'document-shared',
      variables: {
        appName: 'Ubumwe Archive',
        userName: 'Alice',
        documentTitle: 'Budget.pdf',
        sharedByName: 'Bob',
        documentUrl: 'https://example.test/shared/1',
      },
    },
    {
      template: 'document-pending-review',
      variables: {
        appName: 'Ubumwe Archive',
        reviewerName: 'Alice',
        documentTitle: 'Budget.pdf',
        uploadedByName: 'Bob',
        documentUrl: 'https://example.test/documents/1',
      },
    },
    {
      template: 'test-email',
      variables: {
        appName: 'Ubumwe Archive',
        sentAt: '2026-05-25T00:00:00.000Z',
      },
    },
  ];

  it.each(cases)(
    'renders $template as html and text',
    ({ template, variables }) => {
      const rendered = service.render(template, variables);

      expect(rendered.subject).toEqual(expect.any(String));
      expect(rendered.html).toContain('<html>');
      expect(rendered.text).toEqual(expect.any(String));
      expect(rendered.text.length).toBeGreaterThan(20);
    },
  );
});
