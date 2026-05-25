import { DepartmentsService } from './departments.service';

describe('DepartmentsService', () => {
  it('does not unassign a user when removing them from a different department', async () => {
    const prisma = {
      department: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'dept-1',
          name: 'Records',
          _count: { users: 0, categories: 0 },
        }),
      },
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          departmentId: 'dept-2',
        }),
        update: jest.fn(),
      },
      auditLog: { create: jest.fn() },
    } as any;

    const service = new DepartmentsService(prisma);

    await service.removeMember('dept-1', 'user-1', 'actor-1');

    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('audits department category assignment and removal', async () => {
    const prisma = {
      department: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'dept-1',
          name: 'Records',
          _count: { users: 0, categories: 0 },
        }),
      },
      category: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'cat-1',
          departmentId: 'dept-1',
        }),
        update: jest.fn(),
      },
      auditLog: { create: jest.fn() },
    } as any;

    const service = new DepartmentsService(prisma);

    await service.addCategory('dept-1', 'cat-1', 'actor-1');
    await service.removeCategory('dept-1', 'cat-1', 'actor-1');

    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'actor-1',
        action: 'DEPARTMENT_UPDATED',
        details: expect.objectContaining({ change: 'CATEGORY_ASSIGNED' }),
      }),
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'actor-1',
        action: 'DEPARTMENT_UPDATED',
        details: expect.objectContaining({ change: 'CATEGORY_REMOVED' }),
      }),
    });
  });
});
