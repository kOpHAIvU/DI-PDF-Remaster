import { Injectable } from '@nestjs/common';

import { PACKAGE_JSON, STARTED_AT } from './app.constants';
import { AppVersion } from './app.types';

@Injectable()
export class AppService {
  getHello(): string {
    return 'Hello World!';
  }

  getVersion(): AppVersion {
    const commit = (process.env.GIT_COMMIT || process.env.RENDER_GIT_COMMIT || 'unknown').slice(0, 7);
    return {
      name: PACKAGE_JSON.name,
      version: PACKAGE_JSON.version,
      commit,
      label: `${PACKAGE_JSON.version}+${commit}`,
      builtAt: process.env.BUILT_AT || null,
      startedAt: STARTED_AT,
      node: process.version,
    };
  }
}
