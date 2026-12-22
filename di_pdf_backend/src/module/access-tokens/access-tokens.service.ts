import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'crypto';
import dayjs from 'dayjs';
import { Model, Types } from 'mongoose';

import { hashTokenHelper } from '@/common/helpers/util';
import { User } from '@/module/user/schemas/user.schema';

import {
  ACCESS_TOKEN_BYTES,
  ACCESS_TOKEN_NAME_MESSAGE,
  ACCESS_TOKEN_NOT_FOUND_MESSAGE,
  ACCESS_TOKEN_ONLY_MESSAGE,
  ACCESS_TOKEN_PREFIX,
  ACCESS_TOKEN_VISIBLE_CHARS,
  INVALID_ACCESS_TOKEN_MESSAGE,
  LAST_USED_RESOLUTION_MS,
  MAX_ACTIVE_ACCESS_TOKENS,
  TOO_MANY_ACCESS_TOKENS_MESSAGE,
} from './access-tokens.constants';
import {
  AccessTokenIdentity,
  AccessTokenList,
  AccessTokenScope,
  AccessTokenSummary,
  AccessTokenUser,
  CreatedAccessToken,
} from './access-tokens.types';
import { CreateAccessTokenDto } from './dto/create-access-token.dto';
import { AccessToken, AccessTokenDocument } from './schemas/access-token.schema';

/** Personal access tokens for the MCP server (docs/design/mcp-server-design.md, section 3). */
@Injectable()
export class AccessTokensService {
  private readonly logger = new Logger(AccessTokensService.name);

  constructor(
    @InjectModel(AccessToken.name) private readonly tokenModel: Model<AccessToken>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  /** True when an `Authorization: Bearer …` value is an access token rather than a JWT. */
  static isAccessToken(bearer: string | undefined | null): bearer is string {
    return typeof bearer === 'string' && bearer.startsWith(ACCESS_TOKEN_PREFIX);
  }

  async list(userId: string): Promise<AccessTokenList> {
    const tokens = await this.tokenModel
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .lean<(AccessToken & { _id: Types.ObjectId })[]>();
    return { items: tokens.map((token) => this.toSummary(token)), limit: MAX_ACTIVE_ACCESS_TOKENS };
  }

  async create(userId: string, { name, expiresInDays }: CreateAccessTokenDto): Promise<CreatedAccessToken> {
    const trimmed = name.trim();
    if (!trimmed) throw new BadRequestException(ACCESS_TOKEN_NAME_MESSAGE);

    const ownerId = new Types.ObjectId(userId);
    const active = await this.tokenModel.countDocuments({ userId: ownerId, expiresAt: { $gt: new Date() } });
    if (active >= MAX_ACTIVE_ACCESS_TOKENS) throw new BadRequestException(TOO_MANY_ACCESS_TOKENS_MESSAGE);

    const token = ACCESS_TOKEN_PREFIX + randomBytes(ACCESS_TOKEN_BYTES).toString('base64url');
    const created = await this.tokenModel.create({
      userId: ownerId,
      name: trimmed,
      tokenHash: hashTokenHelper(token),
      lastFour: token.slice(-ACCESS_TOKEN_VISIBLE_CHARS),
      scope: AccessTokenScope.READ,
      expiresAt: dayjs().add(expiresInDays, 'day').toDate(),
    });
    return { ...this.toSummary(created), token };
  }

  /** Revokes (deletes) one of the caller's tokens. Also how an expired token is removed from the list. */
  async revoke(userId: string, tokenId: string) {
    if (!Types.ObjectId.isValid(tokenId)) throw new NotFoundException(ACCESS_TOKEN_NOT_FOUND_MESSAGE);
    const { deletedCount } = await this.tokenModel.deleteOne({
      _id: new Types.ObjectId(tokenId),
      userId: new Types.ObjectId(userId),
    });
    if (!deletedCount) throw new NotFoundException(ACCESS_TOKEN_NOT_FOUND_MESSAGE);
    return { revoked: true };
  }

  /** Every token of the user stops working: called after a password change or reset. */
  async revokeAll(userId: Types.ObjectId | string) {
    await this.tokenModel.deleteMany({ userId: new Types.ObjectId(userId.toString()) });
  }

  /** `GET /auth/tokens/current`: what the token in use may do and until when. */
  current(user: Partial<AccessTokenUser> | undefined): AccessTokenIdentity {
    if (!user?.accessToken) throw new ForbiddenException(ACCESS_TOKEN_ONLY_MESSAGE);
    return user.accessToken;
  }

  /**
   * Checks a token for `JwtAuthGuard` and returns the `req.user` it stands for.
   * Unknown, expired and revoked tokens, and tokens of deleted accounts, all answer the same 401.
   */
  async authenticate(token: string): Promise<AccessTokenUser> {
    const record = await this.tokenModel.findOne({ tokenHash: hashTokenHelper(token) });
    if (!record || record.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException(INVALID_ACCESS_TOKEN_MESSAGE);
    }

    const user = await this.userModel.findById(record.userId).select('gmail').lean<{ gmail?: string }>();
    if (!user) throw new UnauthorizedException(INVALID_ACCESS_TOKEN_MESSAGE);

    await this.touch(record);
    return {
      _id: record.userId.toString(),
      username: user.gmail ?? '',
      accessToken: {
        id: record._id.toString(),
        name: record.name,
        scope: record.scope,
        expiresAt: record.expiresAt,
      },
    };
  }

  /** Updates "last used" at most once per `LAST_USED_RESOLUTION_MS`; a failure never blocks the request. */
  private async touch(record: AccessTokenDocument) {
    const now = Date.now();
    if (record.lastUsedAt && now - record.lastUsedAt.getTime() < LAST_USED_RESOLUTION_MS) return;
    try {
      await this.tokenModel.updateOne({ _id: record._id }, { $set: { lastUsedAt: new Date(now) } });
    } catch (error) {
      this.logger.warn(`Could not record the last use of access token ${record._id.toString()}: ${String(error)}`);
    }
  }

  private toSummary(token: AccessToken & { _id: Types.ObjectId }): AccessTokenSummary {
    return {
      id: token._id.toString(),
      name: token.name,
      lastFour: token.lastFour,
      scope: token.scope,
      createdAt: token.createdAt,
      expiresAt: token.expiresAt,
      lastUsedAt: token.lastUsedAt ?? null,
    };
  }
}
