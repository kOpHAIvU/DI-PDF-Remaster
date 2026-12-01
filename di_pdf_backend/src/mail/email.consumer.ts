import { Controller } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { MailerService } from '@nestjs-modules/mailer';

import { AddUserPermissionDto } from '@/module/pdf-files/dto/add-user-permission.dto';
import { User } from '@/module/user/schemas/user.schema';

interface Invite {
  user: User;
  owner: User;
  userPermission: AddUserPermissionDto;
  file: any;
}

@Controller()
export class EmailConsumer {
  constructor(private readonly mailerService: MailerService) {}

  @EventPattern('send_activation_email')
  async handleSendActivationEmail(@Payload() data: any) {
    const { to, name, code } = data;

    await this.mailerService.sendMail({
      to,
      subject: 'Activate your DI-PDF account',
      template: 'register',
      context: {
        url: process.env.FE_URI,
        name,
        activationCode: code,
      },
      attachments: [
        {
          filename: 'logo.png',
          path: process.cwd() + '/src/mail/assets/logo.png',
          cid: 'logo',
        },
      ],
    });
  }

  @EventPattern('send_reset_password_email')
  async handleSendResetPasswordEmail(@Payload() data: { to: string; name: string; token: string; minutes: number }) {
    const { to, name, token, minutes } = data;

    await this.mailerService.sendMail({
      to,
      subject: 'Reset your DI-PDF password',
      template: 'reset-password',
      context: {
        name,
        minutes,
        resetUrl: `${process.env.FE_URI}/auth/reset-password?token=${token}`,
      },
      attachments: [
        {
          filename: 'logo.png',
          path: process.cwd() + '/src/mail/assets/logo.png',
          cid: 'logo',
        },
      ],
    });
  }

  @EventPattern('send_invitation')
  async handleSendInvitation(@Payload() data: Invite) {
    const { user, owner, userPermission, file } = data;
    await this.mailerService.sendMail({
      to: user?.gmail,
      subject: `${owner?.fullName ?? 'Someone'} shared "${file.fileName}" with you on DI-PDF`,
      template: 'invite',
      context: {
        owner: owner?.fullName,
        permission: userPermission.access,
        fileName: file.fileName,
        inviteName: user?.fullName,
        url: `${process.env.FE_URI}/file/${file._id}`,
      },
      attachments: [
        {
          filename: 'logo.png',
          path: process.cwd() + '/src/mail/assets/logo.png',
          cid: 'logo',
        },
      ],
    });
  }
}
