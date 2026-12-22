import { ExecutionContext, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Model, Types } from 'mongoose';

import { AccessTokenScope } from '@/module/access-tokens/access-tokens.types';

import { FileAccessGuard } from './file-access.guard';
import { FileAccessRequest, FileRole, FileRoleRequirement } from './file-access.types';
import { PdfFile } from './schemas/pdf-file.schema';

const owner = new Types.ObjectId();
const editor = new Types.ObjectId();
const viewer = new Types.ObjectId();
const stranger = new Types.ObjectId();
const fileId = new Types.ObjectId().toString();

const makeFile = (isPublic = true) => ({
  _id: fileId,
  ownerId: owner,
  isPublic,
  sharedWith: [
    { userId: editor, access: 'Edit' },
    { userId: viewer, access: 'View' },
  ],
  sharedLink: [
    { token: 'edit-token', access: 'Edit' },
    { token: 'view-token', access: 'View' },
  ],
});

function setup(
  requirement: FileRoleRequirement | undefined,
  {
    user,
    file = makeFile(),
    id = fileId,
    shared,
    viaToken = false,
  }: { user?: Types.ObjectId; file?: unknown; id?: unknown; shared?: string; viaToken?: boolean },
) {
  const reflector = { get: jest.fn().mockReturnValue(requirement) } as unknown as Reflector;
  const model = { findById: jest.fn().mockResolvedValue(file) };
  const req = {
    params: { id },
    body: { fileId: id },
    query: shared ? { shared } : {},
    user: user && {
      _id: user.toString(),
      username: 'u',
      ...(viaToken && { accessToken: { id: 't', name: 'MCP', scope: AccessTokenScope.READ, expiresAt: new Date() } }),
    },
  } as FileAccessRequest;
  const context = {
    getHandler: () => undefined,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;

  const guard = new FileAccessGuard(reflector, model as unknown as Model<PdfFile>);
  return { run: () => guard.canActivate(context), req, model };
}

const need = (
  role: FileRole,
  from: FileRoleRequirement['from'] = { in: 'params', key: 'id' },
): FileRoleRequirement => ({
  role,
  from,
  allowShareLink: false,
});
const viaLink = (role: FileRole): FileRoleRequirement => ({ ...need(role), allowShareLink: true });

describe('FileAccessGuard', () => {
  it('lets routes without @RequireFileRole through without loading anything', async () => {
    const { run, model } = setup(undefined, {});
    await expect(run()).resolves.toBe(true);
    expect(model.findById).not.toHaveBeenCalled();
  });

  it('answers 404 for a malformed id and for a missing file', async () => {
    await expect(setup(need(FileRole.READ), { id: 'nope' }).run()).rejects.toBeInstanceOf(NotFoundException);
    await expect(setup(need(FileRole.READ), { file: null }).run()).rejects.toBeInstanceOf(NotFoundException);
  });

  it('reads the id from the body when told to', async () => {
    const { run, req } = setup(need(FileRole.OWNER, { in: 'body', key: 'fileId' }), { user: owner });
    await expect(run()).resolves.toBe(true);
    expect(req.fileContext?.access).toBe('Owner');
  });

  it.each([
    ['owner', owner, FileRole.OWNER],
    ['editor', editor, FileRole.EDIT],
    ['viewer', viewer, FileRole.READ],
  ])('allows the %s at their own level', async (_name, user, role) => {
    await expect(setup(need(role), { user }).run()).resolves.toBe(true);
  });

  it.each([
    ['editor needs owner', editor, FileRole.OWNER],
    ['viewer needs edit', viewer, FileRole.EDIT],
    ['stranger needs read', stranger, FileRole.READ],
  ])('refuses: %s', async (_name, user, role) => {
    await expect(setup(need(role), { user }).run()).rejects.toThrow(new ForbiddenException('You have no permission'));
  });

  it('lets only the owner into a private file', async () => {
    await expect(setup(need(FileRole.READ), { user: owner, file: makeFile(false) }).run()).resolves.toBe(true);
    await expect(setup(need(FileRole.READ), { user: editor, file: makeFile(false) }).run()).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('gives a signed-out visitor with a link read-only Guest access', async () => {
    const { run, req } = setup(viaLink(FileRole.READ), { shared: 'edit-token' });
    await expect(run()).resolves.toBe(true);
    expect(req.fileContext?.access).toBe('Guest');
    await expect(setup(viaLink(FileRole.EDIT), { shared: 'edit-token' }).run()).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('raises a signed-in viewer through an edit link, and a view link never lowers an editor', async () => {
    const raised = setup(viaLink(FileRole.EDIT), { user: viewer, shared: 'edit-token' });
    await expect(raised.run()).resolves.toBe(true);
    const kept = setup(viaLink(FileRole.EDIT), { user: editor, shared: 'view-token' });
    await expect(kept.run()).resolves.toBe(true);
    expect(kept.req.fileContext?.access).toBe('Edit');
  });

  it('reports a bad token only when the caller has no access of their own', async () => {
    await expect(setup(viaLink(FileRole.READ), { user: stranger, shared: 'bad' }).run()).rejects.toThrow(
      new ForbiddenException('Shared not found'),
    );
    await expect(setup(viaLink(FileRole.READ), { user: viewer, shared: 'bad' }).run()).resolves.toBe(true);
  });

  it('ignores share links on routes that do not opt in', async () => {
    await expect(setup(need(FileRole.READ), { shared: 'view-token' }).run()).rejects.toBeInstanceOf(ForbiddenException);
    await expect(setup(need(FileRole.READ), { user: stranger, shared: 'view-token' }).run()).rejects.toThrow(
      new ForbiddenException('You have no permission'),
    );
  });

  it('ignores share links for requests made with an access token', async () => {
    await expect(setup(viaLink(FileRole.READ), { user: stranger, shared: 'view-token' }).run()).resolves.toBe(true);
    await expect(
      setup(viaLink(FileRole.READ), { user: stranger, shared: 'view-token', viaToken: true }).run(),
    ).rejects.toThrow(new ForbiddenException('You have no permission'));
    await expect(setup(viaLink(FileRole.READ), { user: viewer, viaToken: true }).run()).resolves.toBe(true);
  });
});
