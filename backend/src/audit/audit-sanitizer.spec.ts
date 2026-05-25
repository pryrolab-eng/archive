import { AUDIT_REDACTED_VALUE, sanitizeAuditDetails } from './audit-sanitizer';

describe('sanitizeAuditDetails', () => {
  it('redacts sensitive fields recursively', () => {
    const result = sanitizeAuditDetails({
      changedKeys: ['SMTP_PASSWORD'],
      smtpPassword: 'mail-secret',
      nested: {
        resetToken: 'token-value',
        authorization: 'Bearer abc',
        providerPreset: 'GMAIL',
      },
      safe: {
        documentTitle: 'Minutes.pdf',
      },
    });

    expect(result).toEqual({
      changedKeys: ['SMTP_PASSWORD'],
      smtpPassword: AUDIT_REDACTED_VALUE,
      nested: {
        resetToken: AUDIT_REDACTED_VALUE,
        authorization: AUDIT_REDACTED_VALUE,
        providerPreset: 'GMAIL',
      },
      safe: {
        documentTitle: 'Minutes.pdf',
      },
    });
  });
});
