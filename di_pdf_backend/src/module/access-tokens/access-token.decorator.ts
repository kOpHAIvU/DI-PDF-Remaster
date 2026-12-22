import { SetMetadata } from '@nestjs/common';

import { ACCESS_TOKEN_SCOPE_KEY } from './access-tokens.constants';
import { AccessTokenScope } from './access-tokens.types';

/**
 * Opens a route to personal access tokens that have `scope`. Routes without it answer 403 to a token, public ones
 * included, so a new route stays closed to tokens until someone opens it here (deny by default).
 */
export const AllowAccessToken = (scope: AccessTokenScope) => SetMetadata(ACCESS_TOKEN_SCOPE_KEY, scope);
