import { AuditController } from './audit.controller';

describe('AuditController', () => {
  it('passes admin audit filters to the service', async () => {
    const auditService = {
      queryLogs: jest.fn(async () => []),
    };
    const controller = new AuditController(auditService as any);

    await controller.getLogs(
      'user-1',
      'USER_LOGIN_FAILED',
      'security',
      '2026-05-01',
      '2026-05-25',
      '25',
    );

    expect(auditService.queryLogs).toHaveBeenCalledWith({
      userId: 'user-1',
      action: 'USER_LOGIN_FAILED',
      category: 'security',
      dateFrom: '2026-05-01',
      dateTo: '2026-05-25',
      limit: '25',
    });
  });
});
