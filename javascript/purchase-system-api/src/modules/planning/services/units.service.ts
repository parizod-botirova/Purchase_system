import { Injectable } from '@nestjs/common';
import type { UnitRow } from '../entities/planning.entity.js';
import { UnitsRepository } from '../repositories/units.repository.js';

@Injectable()
export class UnitsService {
  constructor(private readonly units: UnitsRepository) {}

  list(): Promise<UnitRow[]> {
    return this.units.list();
  }
}
