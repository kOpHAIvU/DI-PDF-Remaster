import { CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { meetsFileRole, resolveFileAccess } from './file-access';
import { FILE_ROLE_KEY } from './file-access.constants';
import { FileAccessRequest, FileRoleRequirement } from './file-access.types';
import { FILE_NOT_FOUND, NO_PERMISSION, SHARED_NOT_FOUND } from './pdf-files.constants';
import { PdfFile } from './schemas/pdf-file.schema';

/**
 * Checks the caller's role on a file before the handler runs. Attach it with `@RequireFileRole(...)`.
 *
 * Runs after the global `JwtAuthGuard`, so `req.user` is set for signed-in callers (and may be undefined on
 * `@Public()` routes). A `?shared=<token>` query is honoured only on routes declared with `allowShareLink`, and never
 * for a request made with an access token.
 * On success the loaded file and the resolved role are put on `req.fileContext` for `@CurrentFile()`.
 */
@Injectable()
export class FileAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectModel(PdfFile.name) private readonly pdfFileModel: Model<PdfFile>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requirement = this.reflector.get<FileRoleRequirement | undefined>(FILE_ROLE_KEY, context.getHandler());
    if (!requirement) return true;

    const req = context.switchToHttp().getRequest<FileAccessRequest>();
    const source = req[requirement.from.in];
    const fileId = source?.[requirement.from.key];
    // Guards run before validation pipes, so the id is checked here.
    if (typeof fileId !== 'string' || !Types.ObjectId.isValid(fileId)) throw new NotFoundException(FILE_NOT_FOUND);

    const file = await this.pdfFileModel.findById(fileId);
    // A file in Trash is gone for everyone until it is restored (Trash routes don't go through this guard).
    if (!file || file.trashedAt) throw new NotFoundException(FILE_NOT_FOUND);

    // Access tokens (the MCP server) read with the user's own access only: a link opened while signed in would
    // change the stored access (spec, section 2).
    const token = req.query.shared;
    const linksAllowed = requirement.allowShareLink && !req.user?.accessToken;
    const shared = linksAllowed && typeof token === 'string' && token ? token : null;
    const resolved = resolveFileAccess(file, req.user?._id, shared);

    if (!meetsFileRole(resolved.access, requirement.role)) {
      // A bad link only explains the refusal when the caller has no access of their own.
      throw new ForbiddenException(resolved.invalidToken && !resolved.access ? SHARED_NOT_FOUND : NO_PERMISSION);
    }

    req.fileContext = { file, ...resolved };
    return true;
  }
}
