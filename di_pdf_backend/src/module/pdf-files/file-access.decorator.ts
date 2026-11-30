import { applyDecorators, createParamDecorator, ExecutionContext, SetMetadata, UseGuards } from '@nestjs/common';

import { DEFAULT_FILE_ID_SOURCE, FILE_ROLE_KEY } from './file-access.constants';
import { FileAccessGuard } from './file-access.guard';
import { FileAccessRequest, FileContext, FileRole, FileRoleOptions, FileRoleRequirement } from './file-access.types';

/**
 * Requires the caller to have at least `role` on the file whose id is at `options.from` (default: the `:id` param).
 * Share-link tokens are ignored unless `options.allowShareLink` is set.
 *
 * @example
 *   @RequireFileRole(FileRole.EDIT, { from: { in: 'body', key: 'pdfId' } })
 *   save(@CurrentFile() { file }: FileContext) { … }
 */
export const RequireFileRole = (
  role: FileRole,
  { from = DEFAULT_FILE_ID_SOURCE, allowShareLink = false }: FileRoleOptions = {},
) =>
  applyDecorators(
    SetMetadata(FILE_ROLE_KEY, { role, from, allowShareLink } satisfies FileRoleRequirement),
    UseGuards(FileAccessGuard),
  );

/** The file and role `FileAccessGuard` resolved for this request. Only use on `@RequireFileRole` routes. */
export const CurrentFile = createParamDecorator(
  (_data: unknown, context: ExecutionContext): FileContext =>
    context.switchToHttp().getRequest<FileAccessRequest>().fileContext as FileContext,
);
