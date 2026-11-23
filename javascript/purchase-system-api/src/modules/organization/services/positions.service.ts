import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { ErrorCode } from '@shared/constants/errors.js';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { AppError } from '@shared/errors/app-error.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import type {
  PositionRow,
  PositionTypeRow,
} from '../entities/organization.entity.js';
import { DepartmentsRepository } from '../repositories/departments.repository.js';
import { PositionsRepository } from '../repositories/positions.repository.js';
import type {
  CreatePositionInput,
  CreatePositionTypeInput,
  UpdatePositionInput,
  UpdatePositionTypeInput,
} from '../validators/positions.validator.js';

const AGGREGATE = 'position';

/** Postgres unique-violation on the one-active-head-per-department partial index. */
function isHeadConflict(err: unknown): boolean {
  const e = err as { code?: string; driverError?: { code?: string } };
  return (
    (e?.code === '23505' || e?.driverError?.code === '23505') &&
    JSON.stringify(err).includes('uq_positions_one_head')
  );
}

@Injectable()
export class PositionsService {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    private readonly positions: PositionsRepository,
    private readonly departments: DepartmentsRepository,
    private readonly outbox: OutboxRepository,
  ) {}

  // --- position types ---

  listTypes(): Promise<PositionTypeRow[]> {
    return this.positions.listTypes();
  }

  async createType(
    input: CreatePositionTypeInput,
    actorId: string,
  ): Promise<PositionTypeRow> {
    if (await this.positions.typeCodeTaken(input.code))
      throw new AppError(ErrorCode.CODE_TAKEN);
    const id = await this.db.transaction(async (tx) => {
      const newId = await this.positions.createType(tx, {
        code: input.code,
        name_uz: input.name_uz,
        name_ru: input.name_ru ?? null,
        name_en: input.name_en ?? null,
      });
      await this.outbox.add(tx, AGGREGATE, 'PositionCreated', {
        position_type_id: newId,
        created_by: actorId,
      });
      return newId;
    });
    const type = await this.positions.findTypeById(id);
    if (!type) throw new AppError(ErrorCode.POSITION_NOT_FOUND);
    return type;
  }

  async updateType(
    id: string,
    input: UpdatePositionTypeInput,
    actorId: string,
  ): Promise<PositionTypeRow> {
    const type = await this.positions.findTypeById(id);
    if (!type) throw new AppError(ErrorCode.POSITION_NOT_FOUND);
    await this.db.transaction(async (tx) => {
      await this.positions.updateType(tx, id, {
        name_uz: input.name_uz ?? null,
        name_ru: input.name_ru ?? null,
        name_en: input.name_en ?? null,
        is_active: input.is_active ?? null,
      });
      await this.outbox.add(tx, AGGREGATE, 'PositionUpdated', {
        position_type_id: id,
        updated_by: actorId,
      });
    });
    const updated = await this.positions.findTypeById(id);
    if (!updated) throw new AppError(ErrorCode.POSITION_NOT_FOUND);
    return updated;
  }

  // --- positions ---

  async createInDepartment(
    departmentId: string,
    input: CreatePositionInput,
    actorId: string,
  ): Promise<PositionRow> {
    const dept = await this.departments.findById(departmentId);
    if (!dept) throw new AppError(ErrorCode.DEPARTMENT_NOT_FOUND);
    const type = await this.positions.findTypeById(input.position_type_id);
    if (!type) throw new AppError(ErrorCode.POSITION_NOT_FOUND);
    if (input.is_head && (await this.positions.activeHeadExists(departmentId)))
      throw new AppError(ErrorCode.DEPARTMENT_HEAD_EXISTS);

    let id: string;
    try {
      id = await this.db.transaction(async (tx) => {
        const newId = await this.positions.create(tx, {
          departmentId,
          positionTypeId: input.position_type_id,
          name_uz: input.name_uz,
          name_ru: input.name_ru ?? null,
          name_en: input.name_en ?? null,
          is_head: input.is_head,
        });
        await this.outbox.add(tx, AGGREGATE, 'PositionCreated', {
          position_id: newId,
          created_by: actorId,
        });
        return newId;
      });
    } catch (err) {
      if (isHeadConflict(err)) throw new AppError(ErrorCode.DEPARTMENT_HEAD_EXISTS);
      throw err;
    }
    const position = await this.positions.findById(id);
    if (!position) throw new AppError(ErrorCode.POSITION_NOT_FOUND);
    return position;
  }

  async update(
    id: string,
    input: UpdatePositionInput,
    actorId: string,
  ): Promise<PositionRow> {
    const position = await this.positions.findById(id);
    if (!position) throw new AppError(ErrorCode.POSITION_NOT_FOUND);

    if (input.is_active === false && (await this.positions.activeHolderCount(id)) > 0)
      throw new AppError(ErrorCode.POSITION_IN_USE);
    if (
      input.is_active === true &&
      position.is_head &&
      (await this.positions.activeHeadExists(position.department_id, id))
    )
      throw new AppError(ErrorCode.DEPARTMENT_HEAD_EXISTS);

    try {
      await this.db.transaction(async (tx) => {
        await this.positions.update(tx, id, {
          name_uz: input.name_uz ?? null,
          name_ru: input.name_ru ?? null,
          name_en: input.name_en ?? null,
          is_active: input.is_active ?? null,
        });
        await this.outbox.add(tx, AGGREGATE, 'PositionUpdated', {
          position_id: id,
          updated_by: actorId,
        });
      });
    } catch (err) {
      if (isHeadConflict(err)) throw new AppError(ErrorCode.DEPARTMENT_HEAD_EXISTS);
      throw err;
    }
    const updated = await this.positions.findById(id);
    if (!updated) throw new AppError(ErrorCode.POSITION_NOT_FOUND);
    return updated;
  }
}
