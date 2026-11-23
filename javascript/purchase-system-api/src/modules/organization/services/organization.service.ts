import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { ErrorCode } from '@shared/constants/errors.js';
import { DATA_SOURCE } from '@shared/constants/tokens.js';
import { AppError } from '@shared/errors/app-error.js';
import { OutboxRepository } from '@shared/outbox/outbox.repository.js';
import type { OrganizationRow } from '../entities/organization.entity.js';
import { OrganizationRepository } from '../repositories/organization.repository.js';
import type { UpdateOrganizationInput } from '../validators/organization.validator.js';

const AGGREGATE = 'organization';

/** The single company profile (Part B §7). Read by anyone; edited by the admin. */
@Injectable()
export class OrganizationService {
  constructor(
    @Inject(DATA_SOURCE) private readonly db: DataSource,
    private readonly organization: OrganizationRepository,
    private readonly outbox: OutboxRepository,
  ) {}

  async get(): Promise<OrganizationRow> {
    const org = await this.organization.get();
    if (!org) throw new AppError(ErrorCode.NOT_FOUND);
    return org;
  }

  async update(
    input: UpdateOrganizationInput,
    actorId: string,
  ): Promise<OrganizationRow> {
    await this.db.transaction(async (tx) => {
      await this.organization.update(
        tx,
        {
          name_uz: input.name_uz ?? null,
          name_ru: input.name_ru ?? null,
          name_en: input.name_en ?? null,
          legal_name: input.legal_name ?? null,
          stir: input.stir ?? null,
          address: input.address ?? null,
        },
        actorId,
      );
      await this.outbox.add(tx, AGGREGATE, 'OrganizationUpdated', {
        updated_by: actorId,
      });
    });
    return this.get();
  }
}
