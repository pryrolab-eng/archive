import { Test, TestingModule } from '@nestjs/testing';
import { StatsController } from './stats.controller';
import { StatsService } from './stats.service';
import { PermissionsService } from '../permissions/permissions.service';

describe('StatsController', () => {
  let controller: StatsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StatsController],
      providers: [
        {
          provide: StatsService,
          useValue: {
            getDashboardSummary: jest.fn(),
            getCounts: jest.fn(),
            getRecentDocuments: jest.fn(),
            getStorageStats: jest.fn(),
            getFileActivity: jest.fn(),
            getStorageHealth: jest.fn(),
          },
        },
        {
          provide: PermissionsService,
          useValue: {
            getUserPermissions: jest.fn().mockResolvedValue(new Set()),
          },
        },
      ],
    }).compile();

    controller = module.get<StatsController>(StatsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
