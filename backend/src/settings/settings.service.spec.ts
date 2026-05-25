import { SettingsService, MASKED_SECRET_VALUE } from './settings.service';

describe('SettingsService secrets', () => {
  const records = new Map<
    string,
    { key: string; value: string; updatedAt: Date; updatedBy?: string }
  >();
  const prisma = {
    systemSetting: {
      findUnique: jest.fn(
        ({ where }: { where: { key: string } }) =>
          records.get(where.key) ?? null,
      ),
      create: jest.fn(
        ({
          data,
        }: {
          data: { key: string; value: string; updatedBy?: string };
        }) => {
          records.set(data.key, { ...data, updatedAt: new Date() });
          return records.get(data.key);
        },
      ),
      findMany: jest.fn(() => Array.from(records.values())),
      upsert: jest.fn(({ where, update, create }) => {
        const existing = records.get(where.key);
        records.set(where.key, {
          key: where.key,
          value: existing ? update.value : create.value,
          updatedBy: existing ? update.updatedBy : create.updatedBy,
          updatedAt: new Date(),
        });
        return records.get(where.key);
      }),
    },
  };

  beforeEach(() => {
    records.clear();
    jest.clearAllMocks();
    process.env.EMAIL_ENCRYPTION_KEY = 'test-email-encryption-key';
  });

  it('encrypts SMTP password, decrypts internally, and masks on read-all', async () => {
    const service = new SettingsService(prisma as any);

    await service.set('SMTP_PASSWORD', 'super-secret', 'user-1');

    expect(records.get('SMTP_PASSWORD')?.value).not.toBe('super-secret');
    await expect(service.get('SMTP_PASSWORD')).resolves.toBe('super-secret');

    const all = await service.getAll();
    expect(all.SMTP_PASSWORD.value).toBe(MASKED_SECRET_VALUE);
  });

  it('does not overwrite a saved secret with the mask value', async () => {
    const service = new SettingsService(prisma as any);

    await service.set('SMTP_PASSWORD', 'super-secret', 'user-1');
    const encrypted = records.get('SMTP_PASSWORD')?.value;

    await service.set('SMTP_PASSWORD', MASKED_SECRET_VALUE, 'user-1');

    expect(records.get('SMTP_PASSWORD')?.value).toBe(encrypted);
    await expect(service.get('SMTP_PASSWORD')).resolves.toBe('super-secret');
  });

  it('encrypts and masks storage provider secrets', async () => {
    const service = new SettingsService(prisma as any);

    await service.set('S3_SECRET_ACCESS_KEY', 's3-secret', 'user-1');
    await service.set('GCS_SERVICE_ACCOUNT_KEY', '{"private_key":"gcs"}', 'user-1');
    await service.set('DROPBOX_REFRESH_TOKEN', 'dropbox-refresh', 'user-1');

    expect(records.get('S3_SECRET_ACCESS_KEY')?.value).not.toBe('s3-secret');
    await expect(service.get('S3_SECRET_ACCESS_KEY')).resolves.toBe('s3-secret');
    await expect(service.get('GCS_SERVICE_ACCOUNT_KEY')).resolves.toBe(
      '{"private_key":"gcs"}',
    );
    await expect(service.get('DROPBOX_REFRESH_TOKEN')).resolves.toBe(
      'dropbox-refresh',
    );

    const all = await service.getAll();
    expect(all.S3_SECRET_ACCESS_KEY.value).toBe(MASKED_SECRET_VALUE);
    expect(all.GCS_SERVICE_ACCOUNT_KEY.value).toBe(MASKED_SECRET_VALUE);
    expect(all.DROPBOX_REFRESH_TOKEN.value).toBe(MASKED_SECRET_VALUE);
  });

  it('does not overwrite storage secrets with the mask value', async () => {
    const service = new SettingsService(prisma as any);

    await service.set('DROPBOX_CLIENT_SECRET', 'dropbox-secret', 'user-1');
    const encrypted = records.get('DROPBOX_CLIENT_SECRET')?.value;

    await service.set('DROPBOX_CLIENT_SECRET', MASKED_SECRET_VALUE, 'user-1');

    expect(records.get('DROPBOX_CLIENT_SECRET')?.value).toBe(encrypted);
    await expect(service.get('DROPBOX_CLIENT_SECRET')).resolves.toBe(
      'dropbox-secret',
    );
  });
});
