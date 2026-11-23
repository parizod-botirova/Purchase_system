import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { ErrorCode } from '@shared/constants/errors.js';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { AppError } from '@shared/errors/app-error.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import { uniqueSlug } from '@shared/validators/slug.validator.js';
import type { DepartmentRow } from '../entities/organization.entity.js';
import { DepartmentsRepository } from '../repositories/departments.repository.js';
import type {
  CreateDepartmentInput,
  ListDepartmentsQuery,
  UpdateDepartmentInput,
} from '../validators/departments.validator.js';

const AGGREGATE = 'department';

@Injectable()
export class DepartmentsService {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    private readonly departments: DepartmentsRepository,
    private readonly outbox: OutboxRepository,
  ) {}

  async list(query: ListDepartmentsQuery): Promise<{
    items: DepartmentRow[];
    page: number;
    limit: number;
    total: number;
  }> {
    const { items, total } = await this.departments.list({
      search: query.search,
      isActive: query.is_active,
      sort: query.sort,
      order: query.order,
      page: query.page,
      limit: query.limit,
    });
    return { items, page: query.page, limit: query.limit, total };
  }

  async stats(): Promise<{ total: number; active: number; inactive: number }> {
    return this.departments.stats();
  }

  async card(slug: string): Promise<Record<string, unknown>> {
    const dept = await this.departments.findBySlug(slug);
    if (!dept) throw new AppError(ErrorCode.DEPARTMENT_NOT_FOUND);
    const positions = await this.departments.positionsOf(dept.id);
    return { ...dept, positions };
  }

  async create(
    input: CreateDepartmentInput,
    actorId: string,
  ): Promise<DepartmentRow> {
    const slug = await uniqueSlug(input.name_uz, (s) => this.departments.slugTaken(s));
    const id = await this.db.transaction(async (tx) => {
      const newId = await this.departments.create(tx, {
        slug,
        name_uz: input.name_uz,
        name_ru: input.name_ru ?? null,
        name_en: input.name_en ?? null,
        description_uz: input.description_uz ?? null,
        description_ru: input.description_ru ?? null,
        description_en: input.description_en ?? null,
      });
      await this.outbox.add(tx, AGGREGATE, 'DepartmentCreated', {
        department_id: newId,
        created_by: actorId,
      });
      return newId;
    });
    const dept = await this.departments.findById(id);
    if (!dept) throw new AppError(ErrorCode.DEPARTMENT_NOT_FOUND);
    return dept;
  }

  async update(
    id: string,
    input: UpdateDepartmentInput,
    actorId: string,
  ): Promise<DepartmentRow> {
    const dept = await this.departments.findById(id);
    if (!dept) throw new AppError(ErrorCode.DEPARTMENT_NOT_FOUND);

    if (input.is_active === false && (await this.departments.hasActiveUsers(id)))
      throw new AppError(ErrorCode.DEPARTMENT_HAS_ACTIVE_USERS);

    await this.db.transaction(async (tx) => {
      await this.departments.update(tx, id, {
        name_uz: input.name_uz ?? null,
        name_ru: input.name_ru ?? null,
        name_en: input.name_en ?? null,
        description_uz: input.description_uz ?? null,
        description_ru: input.description_ru ?? null,
        description_en: input.description_en ?? null,
      });
      if (input.is_active !== undefined) {
        await this.departments.setActive(tx, id, input.is_active);
      }
      await this.outbox.add(tx, AGGREGATE, 'DepartmentUpdated', {
        department_id: id,
        updated_by: actorId,
      });
    });
    const updated = await this.departments.findById(id);
    if (!updated) throw new AppError(ErrorCode.DEPARTMENT_NOT_FOUND);
    return updated;
  }
}
