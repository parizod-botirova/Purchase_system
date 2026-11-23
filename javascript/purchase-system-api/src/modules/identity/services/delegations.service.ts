import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { ErrorCode } from '@shared/constants/errors.js';
import { AppError } from '@shared/errors/app-error.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import type { DelegationRow } from '../entities/delegation.entity.js';
import { DelegationsRepository } from '../repositories/delegations.repository.js';
import { PermissionsService } from './permissions.service.js';
import type {
  CreateDelegationInput,
  ListDelegationsQuery,
} from '../validators/delegations.validator.js';

/** Postgres exclusion-constraint violation (ex_user_delegations_no_overlap). */
function isExclusionViolation(err: unknown): boolean {
  const e = err as { code?: string; driverError?: { code?: string } };
  return e?.driverError?.code === '23P01' || e?.code === '23P01';
}

@Injectable()
export class DelegationsService {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    private readonly repo: DelegationsRepository,
    private readonly outbox: OutboxRepository,
    private readonly permissions: PermissionsService,
  ) {}

  async list(query: ListDelegationsQuery): Promise<{
    items: DelegationRow[];
    page: number;
    limit: number;
    total: number;
  }> {
    const { items, total } = await this.repo.list({
      active: query.active,
      userId: query.user_id,
      page: query.page,
      limit: query.limit,
    });
    return { items, page: query.page, limit: query.limit, total };
  }

  async create(
    input: CreateDelegationInput,
    actorId: string,
  ): Promise<DelegationRow | null> {
    if ((await this.repo.countUsers([input.user_id, input.delegate_id])) < 2)
      throw new AppError(ErrorCode.USER_NOT_FOUND);

    let id: string;
    try {
      id = await this.db.transaction(async (tx) => {
        const created = await this.repo.create(tx, {
          userId: input.user_id,
          delegateId: input.delegate_id,
          startsOn: input.starts_on,
          endsOn: input.ends_on,
          reason: input.reason,
          createdBy: actorId,
        });
        await this.outbox.add(tx, 'delegation', 'DelegationCreated', {
          delegation_id: created,
          user_id: input.user_id,
          delegate_id: input.delegate_id,
        });
        return created;
      });
    } catch (err) {
      if (isExclusionViolation(err))
        throw new AppError(ErrorCode.DELEGATION_OVERLAP);
      throw err;
    }
    // The delegate's effective permissions changed.
    await this.permissions.invalidate(input.delegate_id);
    return this.repo.findById(id);
  }

  async revoke(id: string, actorId: string): Promise<DelegationRow | null> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new AppError(ErrorCode.DELEGATION_NOT_FOUND);
    if (!existing.revoked_at) {
      await this.db.transaction(async (tx) => {
        await this.repo.revoke(tx, id, actorId);
        await this.outbox.add(tx, 'delegation', 'DelegationRevoked', {
          delegation_id: id,
          user_id: existing.user_id,
          delegate_id: existing.delegate_id,
        });
      });
      await this.permissions.invalidate(existing.delegate_id);
    }
    return this.repo.findById(id);
  }
}
