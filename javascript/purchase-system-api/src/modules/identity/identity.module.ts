import { Module } from '@nestjs/common';
import { AuthController } from './controllers/auth.controller.js';
import { DelegationsController } from './controllers/delegations.controller.js';
import { RolesController } from './controllers/roles.controller.js';
import { UsersController } from './controllers/users.controller.js';
import { DelegationsRepository } from './repositories/delegations.repository.js';
import { RolesRepository } from './repositories/roles.repository.js';
import { UsersRepository } from './repositories/users.repository.js';
import { SessionsRepository } from './repositories/sessions.repository.js';
import { SignInAttemptsRepository } from './repositories/sign-in-attempts.repository.js';
import { AuthService } from './services/auth.service.js';
import { DelegationsService } from './services/delegations.service.js';
import { PasswordService } from './services/password.service.js';
import { PermissionsService } from './services/permissions.service.js';
import { RolesService } from './services/roles.service.js';
import { TokenService } from './services/token.service.js';
import { UsersService } from './services/users.service.js';

/** Module 01 (identity): sign-in, sessions, permissions, users, roles, delegations.
 * CoreModule (global) provides DATA_SOURCE, SequencesService, SettingsService and the
 * transactional OutboxRepository. */
@Module({
  controllers: [
    AuthController,
    UsersController,
    RolesController,
    DelegationsController,
  ],
  providers: [
    AuthService,
    UsersService,
    RolesService,
    DelegationsService,
    TokenService,
    PasswordService,
    PermissionsService,
    UsersRepository,
    RolesRepository,
    DelegationsRepository,
    SessionsRepository,
    SignInAttemptsRepository,
  ],
  exports: [PermissionsService, UsersRepository, SessionsRepository],
})
export class IdentityModule {}
