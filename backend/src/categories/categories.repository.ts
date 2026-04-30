import { Category } from './category.interface';

export const CATEGORIES_REPOSITORY = 'CATEGORIES_REPOSITORY';

export interface CreateCategoryDto {
  name: string;
  description?: string;
}

export interface CategoriesRepository {
  findAll(): Promise<Category[]>;
  findById(id: string): Promise<Category | undefined>;
  create(data: CreateCategoryDto): Promise<Category>;
  delete(id: string): Promise<void>;
}
