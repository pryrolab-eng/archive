import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PermissionsService } from '../permissions/permissions.service';
import { Permission } from '@prisma/client';

export interface SearchResultItem {
  id: string;
  type: 'document' | 'category' | 'user';
  title: string;
  subtitle: string;
}

export interface SearchResponse {
  documents: SearchResultItem[];
  categories: SearchResultItem[];
  users: SearchResultItem[];
}

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionsService: PermissionsService,
  ) {}

  async search(q: string, type: string, userId: string, userRole: string): Promise<SearchResponse> {
    if (!q || q.length < 1) {
      return { documents: [], categories: [], users: [] };
    }

    const isAdmin = userRole === 'ADMIN';
    const permissions = isAdmin
      ? new Set(Object.values(Permission))
      : await this.permissionsService.getUserPermissions(userId);

    const canViewDocs = isAdmin || permissions.has(Permission.DOCUMENT_VIEW);
    const canViewCats = isAdmin || permissions.has(Permission.CATEGORY_VIEW);
    const canViewUsers = isAdmin || permissions.has(Permission.USER_VIEW);

    const includeAll = type === 'all';

    const [documents, categories, users] = await Promise.all([
      // Documents
      (includeAll || type === 'documents') && canViewDocs
        ? this.searchDocuments(q, userId, userRole, permissions)
        : Promise.resolve([]),

      // Categories
      (includeAll || type === 'categories') && canViewCats
        ? this.searchCategories(q)
        : Promise.resolve([]),

      // Users
      (includeAll || type === 'users') && canViewUsers
        ? this.searchUsers(q)
        : Promise.resolve([]),
    ]);

    return { documents, categories, users };
  }

  private async searchDocuments(
    q: string,
    userId: string,
    userRole: string,
    permissions: Set<Permission>,
  ): Promise<SearchResultItem[]> {
    const isAdmin = userRole === 'ADMIN';
    const canApprove = isAdmin || permissions.has(Permission.DOCUMENT_APPROVE);

    const where: any = {
      isDeleted: false,
      OR: [
        { title: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { originalFilename: { contains: q, mode: 'insensitive' } },
      ],
    };

    if (!isAdmin) {
      const visibilityOr: any[] = [
        { status: 'APPROVED' },
        { uploadedById: userId },
        {
          accessGrants: {
            some: {
              userId,
              permissions: { hasSome: ['VIEW', 'MANAGE'] },
              OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
            },
          },
        },
      ];
      if (canApprove) {
        visibilityOr.push({ status: { in: ['PENDING', 'REJECTED'] } });
      }
      where.AND = [{ OR: visibilityOr }];
    }

    const rows = await this.prisma.document.findMany({
      where,
      select: { id: true, title: true, classification: true, status: true },
      take: 10,
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((d) => ({
      id: d.id,
      type: 'document' as const,
      title: d.title,
      subtitle: `${d.classification} · ${d.status}`,
    }));
  }

  private async searchCategories(q: string): Promise<SearchResultItem[]> {
    const rows = await this.prisma.category.findMany({
      where: {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
        ],
      },
      select: { id: true, name: true, description: true },
      take: 10,
    });

    return rows.map((c) => ({
      id: c.id,
      type: 'category' as const,
      title: c.name,
      subtitle: c.description || 'No description',
    }));
  }

  private async searchUsers(q: string): Promise<SearchResultItem[]> {
    const rows = await this.prisma.user.findMany({
      where: {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
        ],
      },
      select: { id: true, name: true, email: true, role: { select: { name: true } } },
      take: 10,
    });

    return rows.map((u) => ({
      id: u.id,
      type: 'user' as const,
      title: u.name || u.email,
      subtitle: u.email,
    }));
  }
}
