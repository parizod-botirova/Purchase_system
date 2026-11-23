import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'is_public';

/** Opt a route or controller out of authentication (deny-by-default otherwise). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
