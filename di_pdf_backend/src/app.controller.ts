import { Controller, Get } from '@nestjs/common';

import { AppService } from './app.service';
import { AppVersion } from './app.types';
import { Public } from './common/decorator/customize';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @Public()
  getHello(): string {
    return this.appService.getHello();
  }

  /** Which build is running. Public, so a deploy can be checked without signing in. */
  @Get('version')
  @Public()
  getVersion(): AppVersion {
    return this.appService.getVersion();
  }
}
