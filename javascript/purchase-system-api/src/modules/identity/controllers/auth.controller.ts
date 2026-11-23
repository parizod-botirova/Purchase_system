import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { AllowPasswordChange } from '@shared/decorators/allow-password-change.decorator.js';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { Public } from '@shared/decorators/public.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok } from '@shared/utils/response.js';
import { AuthService, type RequestContext } from '../services/auth.service.js';
import {
  changePasswordSchema,
  meSettingsSchema,
  refreshSchema,
  signInSchema,
  updateMeSchema,
  upsertSignatureSchema,
  type ChangePasswordInput,
  type MeSettingsInput,
  type RefreshInput,
  type SignInInput,
  type UpdateMeInput,
  type UpsertSignatureInput,
} from '../validators/auth.validator.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  private context(req: FastifyRequest): RequestContext {
    return { ip: req.ip ?? null, userAgent: req.headers['user-agent'] ?? null };
  }

  @Public()
  @Post('sign-in')
  @HttpCode(200)
  async signIn(
    @Body(new ZodValidationPipe(signInSchema)) body: SignInInput,
    @Req() req: FastifyRequest,
  ) {
    return ok(await this.auth.signIn(body.user_id, body.password, this.context(req)));
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Body(new ZodValidationPipe(refreshSchema)) body: RefreshInput,
    @Req() req: FastifyRequest,
  ) {
    return ok(await this.auth.refresh(body.refresh_token, this.context(req)));
  }

  @AllowPasswordChange()
  @Post('sign-out')
  @HttpCode(204)
  async signOut(@CurrentUser() user: AuthUser): Promise<void> {
    await this.auth.signOut(user.session_id);
  }

  @AllowPasswordChange()
  @Post('change-password')
  @HttpCode(204)
  async changePassword(
    @Body(new ZodValidationPipe(changePasswordSchema)) body: ChangePasswordInput,
    @CurrentUser() user: AuthUser,
  ): Promise<void> {
    await this.auth.changePassword(
      user.id,
      user.session_id,
      body.current_password,
      body.new_password,
    );
  }

  @AllowPasswordChange()
  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    return ok(await this.auth.me(user.id));
  }

  @Patch('me')
  async updateMe(
    @Body(new ZodValidationPipe(updateMeSchema)) body: UpdateMeInput,
    @CurrentUser() user: AuthUser,
  ) {
    return ok(await this.auth.updateProfile(user.id, body));
  }

  @Patch('me/settings')
  async updateSettings(
    @Body(new ZodValidationPipe(meSettingsSchema)) body: MeSettingsInput,
    @CurrentUser() user: AuthUser,
  ) {
    return ok(await this.auth.updateSettings(user.id, body.locale));
  }

  @Get('signature')
  async getSignature(@CurrentUser() user: AuthUser) {
    return ok(await this.auth.getSignature(user.id));
  }

  @Put('signature')
  async setSignature(
    @Body(new ZodValidationPipe(upsertSignatureSchema)) body: UpsertSignatureInput,
    @CurrentUser() user: AuthUser,
  ) {
    return ok(await this.auth.setSignature(user.id, body));
  }

  @Delete('signature')
  @HttpCode(204)
  async deleteSignature(@CurrentUser() user: AuthUser): Promise<void> {
    await this.auth.deleteSignature(user.id);
  }

  @Get('sessions')
  async listSessions(@CurrentUser() user: AuthUser) {
    return ok(await this.auth.listSessions(user.id, user.session_id));
  }

  @Delete('sessions')
  @HttpCode(204)
  async revokeOtherSessions(@CurrentUser() user: AuthUser): Promise<void> {
    await this.auth.revokeOtherSessions(user.id, user.session_id);
  }

  @Delete('sessions/:id')
  @HttpCode(204)
  async revokeSession(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<void> {
    await this.auth.revokeSession(user.id, id);
  }
}
