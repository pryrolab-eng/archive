import { Readable } from 'stream';
import { DocumentsController } from './documents.controller';

function makeController(overrides: Partial<{
  documentsService: any;
  settingsService: any;
  storageService: any;
  permissionsService: any;
  eventsService: any;
  prisma: any;
  jwtService: any;
  usersService: any;
}> = {}) {
  return new DocumentsController(
    overrides.documentsService ?? {},
    overrides.settingsService ?? {},
    overrides.storageService ?? {},
    overrides.permissionsService ?? {},
    overrides.eventsService ?? {},
    overrides.prisma ?? {},
    overrides.jwtService ?? {},
    overrides.usersService ?? {},
  );
}

function makeResponse() {
  return {
    set: jest.fn(),
  } as any;
}

describe('DocumentsController storage hardening', () => {
  it('streams downloads from the document saved storage provider for one-time tokens', async () => {
    const stream = Readable.from(['file']);
    const storageService = { getFileStream: jest.fn().mockResolvedValue(stream) };
    const documentsService = {
      validateAndUseToken: jest.fn().mockResolvedValue(true),
      findById: jest.fn().mockResolvedValue({
        id: 'doc-1',
        storageKey: 'doc-key',
        storageProvider: 'S3',
        mimeType: 'application/pdf',
        originalFilename: 'record.pdf',
      }),
    };
    const res = makeResponse();
    res.pipe = jest.fn();
    stream.pipe = jest.fn();

    const controller = makeController({ documentsService, storageService });

    await controller.download(
      'doc-1',
      res,
      { headers: {} } as any,
      'attachment',
      'one-time-token',
    );

    expect(storageService.getFileStream).toHaveBeenCalledWith('doc-key', 'S3');
    expect(stream.pipe).toHaveBeenCalledWith(res);
  });

  it('supports bearer-authenticated downloads without a one-time token', async () => {
    const stream = Readable.from(['file']);
    stream.pipe = jest.fn();
    const storageService = { getFileStream: jest.fn().mockResolvedValue(stream) };
    const documentsService = {
      getForUser: jest.fn().mockResolvedValue({ id: 'doc-1' }),
      findById: jest.fn().mockResolvedValue({
        id: 'doc-1',
        storageKey: 'doc-key',
        storageProvider: 'LOCAL',
        mimeType: 'application/pdf',
        originalFilename: 'record.pdf',
      }),
    };
    const permissionsService = {
      getUserPermissions: jest.fn().mockResolvedValue(new Set(['DOCUMENT_VIEW'])),
    };
    const jwtService = {
      verify: jest.fn().mockReturnValue({
        sub: 'user-1',
        email: 'user@example.test',
        role: 'USER',
      }),
    };
    const usersService = {
      findById: jest.fn().mockResolvedValue({
        id: 'user-1',
        email: 'user@example.test',
        role: { name: 'USER' },
        departmentId: 'dept-1',
      }),
    };

    const controller = makeController({
      documentsService,
      permissionsService,
      storageService,
      jwtService,
      usersService,
    });

    await controller.download(
      'doc-1',
      makeResponse(),
      { headers: { authorization: 'Bearer access-token' } } as any,
      'inline',
    );

    expect(documentsService.getForUser).toHaveBeenCalledWith(
      'user-1',
      'doc-1',
      'USER',
      new Set(['DOCUMENT_VIEW']),
      'dept-1',
    );
    expect(storageService.getFileStream).toHaveBeenCalledWith('doc-key', 'LOCAL');
  });
});
