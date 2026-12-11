import { BadRequestException, HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import dayjs from 'dayjs';
import { Model, Types } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

import {
  ACTIVATION_CODE_TTL_MINUTES,
  ACTIVATION_EXPIRED_MESSAGE,
  INVALID_ACTIVATION_MESSAGE,
} from '@/auth/auth.constants';
import { CreateAuthDto } from '@/auth/dto/create-auth.dto';
import { PaginationDto } from '@/common/dto/pagination.dto';
import { hashPasswordHelper } from '@/common/helpers/util';
import { EmailQueue } from '@/mail/email-queue.service';
import { EMAIL_PATTERN } from '@/mail/email.constants';

import { CreateUserDto } from './dto/create-user.dto';
import { SearchFileDto } from './dto/search-file.dto';
import { User } from './schemas/user.schema';
import { PRIVATE_USER_FIELDS } from './user.constants';
import { StorageUsage, ActivationResult } from './user.types';
import { PdfFileDocument } from '../pdf-files/file-access.types';
import { STORAGE_LIMIT_BYTES } from '../pdf-files/pdf-files.constants';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';

@Injectable()
export class UserService {
  constructor(
    @InjectModel(PdfFile.name)
    private pdfFileModel: Model<PdfFile>,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
    private jwtService: JwtService,
    private readonly emailQueue: EmailQueue,
  ) {}

  isEmailExist = async (gmail: string) => {
    const user = await this.userModel.exists({ gmail });
    if (user) return true;
    return false;
  };

  async create(createUserDto: CreateUserDto) {
    const { gmail, fullName, password } = createUserDto;

    const isExist = await this.isEmailExist(gmail);
    if (isExist) {
      throw new BadRequestException('Gmail has been used.');
    }

    const hashPassword = await hashPasswordHelper(password);
    const user = await this.userModel.create({
      gmail,
      fullName,
      password: hashPassword,
    });

    return {
      user,
    };
  }

  /** The caller's own account, without the password hash or activation-code state. */
  async getProfile(userId: string) {
    const id = new Types.ObjectId(userId);
    const user = await this.userModel.findById(id).select(PRIVATE_USER_FIELDS);

    if (!user) throw new BadRequestException('User not found.');

    return user;
  }

  /** How much of the upload quota the caller has used. */
  async getStorageUsage(userId: string): Promise<StorageUsage> {
    const user = await this.userModel.findById(new Types.ObjectId(userId)).select('usedStorage');

    if (!user) throw new BadRequestException('User not found.');

    return { used: user.usedStorage ?? 0, limit: STORAGE_LIMIT_BYTES };
  }

  async getUserInformation(userId: string) {
    const objectId = new Types.ObjectId(userId);

    const user = await this.userModel.findById(objectId);

    if (!user) throw new BadRequestException('User not found.');

    return {
      _id: user._id,
      gmail: user.gmail,
      fullName: user.fullName,
      avatar: user.avatar,
    };
  }

  /** Owner only (checked by `FileAccessGuard`): only the owner can share, so only they look people up. */
  async searchUser(file: PdfFileDocument, search: SearchFileDto, paginationDto: PaginationDto) {
    const { page = 1, limit = 10 } = paginationDto;
    const skip = (page - 1) * limit;

    const excludedUserIds = [file.ownerId, ...file.sharedWith.map((u) => u.userId)];

    const filter = {
      $and: [{ _id: { $nin: excludedUserIds } }, { $text: { $search: search.searchInput } }],
    };

    const regex = new RegExp(search.searchInput, 'i');

    const user = await this.userModel
      .find({
        _id: { $nin: excludedUserIds },
        $or: [{ gmail: regex }, { fullName: regex }],
      })
      .skip(skip)
      .limit(limit);

    const total = await this.userModel.countDocuments({
      _id: { $nin: excludedUserIds },
      $or: [{ gmail: regex }, { fullName: regex }],
    });

    return {
      user,
      totalRecord: total,
      totalPages: Math.ceil(total / limit),
    };
  }

  async handleRegister(registerDto: CreateAuthDto) {
    const { gmail, password, fullName } = registerDto;

    const gmailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!gmailRegex.test(gmail)) {
      throw new UnauthorizedException('Invalid gmail format');
    }

    const isExist = await this.isEmailExist(gmail);
    if (isExist) {
      throw new BadRequestException('Gmail has been used.');
    }

    const hashPassword = await hashPasswordHelper(password);
    const codeId = uuidv4();
    const user = await this.userModel.create({
      gmail,
      fullName,
      password: hashPassword,
      accountType: 'DEFAULT',
      isActive: false,
      codeId: codeId,
      codeExpired: dayjs().add(ACTIVATION_CODE_TTL_MINUTES, 'minute'),
      lastEmailSentAt: new Date(),
      usedStorage: 0,
    });

    this.emailQueue.send(EMAIL_PATTERN.ACTIVATION, {
      to: user.gmail,
      name: user.fullName ?? user.gmail,
      code: codeId,
    });

    // Never return the user document: it holds the activation code (and the password hash), which would let the
    // caller activate the account without opening the email.
    return { gmail: user.gmail };
  }

  async findByGmail(gmail: string) {
    return await this.userModel.findOne({ gmail });
  }

  async handleActiveAccount(codeId: string): Promise<ActivationResult> {
    if (!codeId) {
      throw new BadRequestException(INVALID_ACTIVATION_MESSAGE);
    }

    const user = await this.userModel.findOne({ codeId: codeId });

    if (!user) {
      throw new BadRequestException(INVALID_ACTIVATION_MESSAGE);
    }

    // The link was opened again after activating: no new token, the frontend just goes to the dashboard.
    if (user.isActive) {
      return { alreadyActive: true };
    }

    // Keep the account so the user can ask for a new link from the same page (POST /auth/resend-activation).
    if (dayjs().isAfter(user.codeExpired)) {
      throw new HttpException(
        { statusCode: HttpStatus.GONE, message: ACTIVATION_EXPIRED_MESSAGE, gmail: user.gmail },
        HttpStatus.GONE,
      );
    }

    user.isActive = true;
    // Keep codeId so opening the link again is recognised as "already active" instead of "invalid".
    user.codeExpired = null;
    await user.save();

    const payload = { username: user.gmail, sub: user._id };

    return {
      access_token: this.jwtService.sign(payload),
    };
  }
}
