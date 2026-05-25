import { BadRequestException } from '@nestjs/common';
import { SettingsController } from './settings.controller';

describe('SettingsController email test', () => {
  it('rejects test email requests without a recipient', async () => {
    const controller = new SettingsController(
      {} as any,
      {} as any,
      {} as any,
      { sendTestEmail: jest.fn() } as any,
      { record: jest.fn() } as any,
    );

    await expect(
      controller.sendTestEmail({ userId: 'admin-1' } as any, {}),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('logs successful test emails without credentials', async () => {
    const auditEvents = { record: jest.fn() };
    const controller = new SettingsController(
      {
        getEmailConfig: jest.fn(async () => ({
          providerPreset: 'GMAIL',
          fromName: 'Archive',
          fromAddress: 'archive@example.test',
          smtpHost: 'smtp.gmail.com',
          smtpPort: 587,
          smtpSecure: false,
          smtpUsername: 'user',
          smtpPassword: 'secret',
        })),
      } as any,
      {} as any,
      {} as any,
      { sendTestEmail: jest.fn() } as any,
      auditEvents as any,
    );

    await controller.sendTestEmail({ userId: 'admin-1' } as any, {
      to: 'admin@example.test',
      smtpPassword: 'secret',
    });

    expect(auditEvents.record).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'admin-1',
        action: 'EMAIL_TEST_SENT',
        details: expect.objectContaining({
          recipient: 'admin@example.test',
          providerPreset: 'GMAIL',
        }),
      }),
    );
    expect(JSON.stringify(auditEvents.record.mock.calls)).not.toContain(
      'secret',
    );
  });

  it('logs email setting updates as changed keys only', async () => {
    const auditEvents = { record: jest.fn() };
    const settingsService = { set: jest.fn(async () => ({})) };
    const controller = new SettingsController(
      settingsService as any,
      {} as any,
      {} as any,
      {} as any,
      auditEvents as any,
    );

    await controller.updateSettings({ userId: 'admin-1' } as any, {
      EMAIL_ENABLED: true,
      SMTP_PASSWORD: 'mail-secret',
    });

    expect(auditEvents.record).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'admin-1',
        action: 'EMAIL_SETTINGS_UPDATED',
        details: expect.objectContaining({
          changedKeys: ['EMAIL_ENABLED', 'SMTP_PASSWORD'],
        }),
      }),
    );
    expect(JSON.stringify(auditEvents.record.mock.calls)).not.toContain(
      'mail-secret',
    );
  });
});
