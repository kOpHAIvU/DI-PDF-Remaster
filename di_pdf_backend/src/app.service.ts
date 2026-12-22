import { Injectable } from '@nestjs/common';

import { PACKAGE_JSON, RELEASE, STARTED_AT } from './app.constants';
import { AppVersion } from './app.types';

@Injectable()
export class AppService {
  getHello(): string {
    return 'Hello World!';
  }

  getVersion(): AppVersion {
    const commit = (process.env.GIT_COMMIT || process.env.RENDER_GIT_COMMIT || 'unknown').slice(0, 7);
    const release = process.env.APP_VERSION || RELEASE;
    return {
      name: PACKAGE_JSON.name,
      version: release ?? 'dev',
      commit,
      label: release ?? `dev+${commit}`,
      builtAt: process.env.BUILT_AT || null,
      startedAt: STARTED_AT,
      node: process.version,
    };
  }
}
