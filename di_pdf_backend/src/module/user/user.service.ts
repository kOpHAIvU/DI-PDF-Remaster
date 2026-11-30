import { BadRequestException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ClientProxy } from '@nestjs/microservices';
import { InjectModel } from '@nestjs/mongoose';
import dayjs from 'dayjs';
import { Model, Types } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

import { CreateAuthDto } from '@/auth/dto/create-auth.dto';
import { PaginationDto } from '@/common/dto/pagination.dto';
import { hashPasswordHelper } from '@/common/helpers/util';

import { CreateUserDto } from './dto/create-user.dto';
import { SearchFileDto } from './dto/search-file.dto';
import { User } from './schemas/user.schema';
import { PdfFile } from '../pdf-files/schemas/pdf-file.schema';

@Injectable()
export class UserService {
  constructor(
    @InjectModel(PdfFile.name)
    private pdfFileModel: Model<PdfFile>,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
    private jwtService: JwtService,
    @Inject('EMAIL_SERVICE') private client: ClientProxy,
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

  async getProfile(userId: string) {
    const id = new Types.ObjectId(userId);
    const user = await this.userModel.findById(id);

    if (!user) throw new BadRequestException('User not found.');

    return user;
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

  async searchUser(search: SearchFileDto, paginationDto: PaginationDto) {
    const fileId = new Types.ObjectId(search.fileId);
    const file = await this.pdfFileModel.findById(fileId);
    const { page = 1, limit = 10 } = paginationDto;
    const skip = (page - 1) * limit;

    if (!file) throw new BadRequestException('File not found.');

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
      codeExpired: dayjs().add(10, 'minutes'),
      lastEmailSentAt: new Date(),
      usedStorage: 0,
    });

    await this.client.emit('send_activation_email', {
      to: user.gmail,
      name: user.fullName ?? user.gmail,
      code: codeId,
    });

    return {
      user,
    };
  }

  async findByGmail(gmail: string) {
    return await this.userModel.findOne({ gmail });
  }

  async handleActiveAccount(codeId: string) {
    if (!codeId) {
      throw new BadRequestException('Invalid activation code.');
    }

    const user = await this.userModel.findOne({ codeId: codeId });

    if (!user) {
      throw new BadRequestException('Invalid or expired activation code.');
    }

    if (dayjs().isAfter(user.codeExpired)) {
      await this.userModel.deleteOne({ _id: user._id });
      throw new BadRequestException('Activation code has expired.');
    }

    user.isActive = true;
    user.codeId = null;
    user.codeExpired = null;
    await user.save();

    const payload = { username: user.gmail, sub: user._id };

    return {
      access_token: this.jwtService.sign(payload),
    };
  }
}
