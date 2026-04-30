import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Category } from './category.interface';
import { CategoriesRepository, CreateCategoryDto } from './categories.repository';

@Injectable()
export class PrismaCategoriesRepository implements CategoriesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<Category[]> {
    const categories = await this.prisma.category.findMany({
      orderBy: { name: 'asc' },
    });
    return categories.map(cat => ({
      ...cat,
      description: cat.description || undefined,
      createdAt: cat.createdAt.toISOString(),
    }));
  }

  async findById(id: string): Promise<Category | undefined> {
    const cat = await this.prisma.category.findUnique({ where: { id } });
    if (!cat) return undefined;
    return {
      ...cat,
      description: cat.description || undefined,
      createdAt: cat.createdAt.toISOString(),
    };
  }

  async create(data: CreateCategoryDto): Promise<Category> {
    const cat = await this.prisma.category.create({
      data: {
        name: data.name,
        description: data.description,
      },
    });
    return {
      ...cat,
      description: cat.description || undefined,
      createdAt: cat.createdAt.toISOString(),
    };
  }

  async delete(id: string): Promise<void> {
    await this.prisma.category.delete({ where: { id } });
  }
}
