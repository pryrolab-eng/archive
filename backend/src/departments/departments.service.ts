import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';

@Injectable()
export class DepartmentsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Departments the current user may assign on document upload (no DEPARTMENT_VIEW required). */
  async listForUploadSelection(
    roleName: string,
    userDepartmentId: string | null,
    hasDocumentViewAll: boolean,
  ) {
    if (roleName === 'ADMIN' || hasDocumentViewAll) {
      return this.prisma.department.findMany({
        orderBy: { name: 'asc' },
        select: { id: true, name: true },
      });
    }
    if (userDepartmentId) {
      const d = await this.prisma.department.findUnique({
        where: { id: userDepartmentId },
        select: { id: true, name: true },
      });
      return d ? [d] : [];
    }
    return [];
  }

  async findAll() {
    return this.prisma.department.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { users: true, categories: true } } },
    });
  }

  async findById(id: string) {
    const dept = await this.prisma.department.findUnique({
      where: { id },
      include: { _count: { select: { users: true, categories: true } } },
    });
    if (!dept) throw new NotFoundException('Department not found');
    return dept;
  }

  async create(dto: CreateDepartmentDto, actorId: string) {
    try {
      const dept = await this.prisma.department.create({ data: dto });
      await this.prisma.auditLog.create({
        data: {
          userId: actorId,
          action: 'DEPARTMENT_CREATED',
          details: { departmentId: dept.id, name: dept.name },
        },
      });
      return dept;
    } catch (e: any) {
      if (e.code === 'P2002') throw new ConflictException('A department with this name already exists');
      throw e;
    }
  }

  async update(id: string, dto: UpdateDepartmentDto, actorId: string) {
    await this.findById(id);
    try {
      const dept = await this.prisma.department.update({ where: { id }, data: dto });
      await this.prisma.auditLog.create({
        data: {
          userId: actorId,
          action: 'DEPARTMENT_UPDATED',
          details: { departmentId: id, changes: dto } as any,
        },
      });
      return dept;
    } catch (e: any) {
      if (e.code === 'P2002') throw new ConflictException('A department with this name already exists');
      throw e;
    }
  }

  async delete(id: string, actorId: string) {
    const dept = await this.findById(id);
    await this.prisma.department.delete({ where: { id } });
    await this.prisma.auditLog.create({
      data: {
        userId: actorId,
        action: 'DEPARTMENT_DELETED',
        details: { departmentId: id, name: dept.name },
      },
    });
    return { success: true };
  }

  async getMembers(departmentId: string) {
    await this.findById(departmentId);
    return this.prisma.user.findMany({
      where: { departmentId },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        role: { select: { name: true } },
      },
    });
  }

  async addMember(departmentId: string, userId: string, actorId: string) {
    const dept = await this.findById(departmentId);
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    const updateData: any = { departmentId };
    if (dept.defaultRoleId) updateData.roleId = dept.defaultRoleId;
    await this.prisma.user.update({ where: { id: userId }, data: updateData });
    await this.prisma.auditLog.create({
      data: {
        userId: actorId,
        action: 'DEPARTMENT_MEMBER_ADDED',
        details: { departmentId, userId },
      },
    });
  }

  async removeMember(departmentId: string, userId: string, actorId: string) {
    await this.findById(departmentId);
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    if (user.departmentId !== departmentId) return;
    await this.prisma.user.update({ where: { id: userId }, data: { departmentId: null } });
    await this.prisma.auditLog.create({
      data: {
        userId: actorId,
        action: 'DEPARTMENT_MEMBER_REMOVED',
        details: { departmentId, userId },
      },
    });
  }

  async getCategories(departmentId: string) {
    await this.findById(departmentId);
    return this.prisma.category.findMany({ where: { departmentId } });
  }

  async addCategory(departmentId: string, categoryId: string, actorId: string) {
    await this.findById(departmentId);
    const cat = await this.prisma.category.findUnique({ where: { id: categoryId } });
    if (!cat) throw new NotFoundException('Category not found');
    await this.prisma.category.update({ where: { id: categoryId }, data: { departmentId } });
    await this.prisma.auditLog.create({
      data: {
        userId: actorId,
        action: 'DEPARTMENT_UPDATED',
        details: { departmentId, categoryId, change: 'CATEGORY_ASSIGNED' },
      },
    });
  }

  async removeCategory(departmentId: string, categoryId: string, actorId: string) {
    await this.findById(departmentId);
    const cat = await this.prisma.category.findUnique({ where: { id: categoryId } });
    if (!cat) throw new NotFoundException('Category not found');
    if (cat.departmentId !== departmentId) return;
    await this.prisma.category.update({ where: { id: categoryId }, data: { departmentId: null } });
    await this.prisma.auditLog.create({
      data: {
        userId: actorId,
        action: 'DEPARTMENT_UPDATED',
        details: { departmentId, categoryId, change: 'CATEGORY_REMOVED' },
      },
    });
  }
}
