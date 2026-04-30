import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CATEGORIES_REPOSITORY, CreateCategoryDto } from './categories.repository';
import type { CategoriesRepository } from './categories.repository';
import { Category } from './category.interface';

@Injectable()
export class CategoriesService {
  constructor(
    @Inject(CATEGORIES_REPOSITORY)
    private readonly categoriesRepository: CategoriesRepository,
  ) {}

  async findAll(): Promise<Category[]> {
    return this.categoriesRepository.findAll();
  }

  async findById(id: string): Promise<Category> {
    const cat = await this.categoriesRepository.findById(id);
    if (!cat) throw new NotFoundException('Category not found');
    return cat;
  }

  async create(dto: CreateCategoryDto): Promise<Category> {
    return this.categoriesRepository.create(dto);
  }

  async delete(id: string): Promise<void> {
    await this.findById(id); // Ensure it exists
    return this.categoriesRepository.delete(id);
  }
}
