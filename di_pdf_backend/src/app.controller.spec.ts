import { Test, TestingModule } from '@nestjs/testing';

import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('version', () => {
    const env = process.env;
    afterEach(() => {
      process.env = env;
    });

    it('returns the package.json version and the short commit', () => {
      process.env = { ...env, GIT_COMMIT: '5e0c520aa11bb22cc33dd44ee55ff66778899aa', BUILT_AT: '2026-12-13T15:00:00Z' };
      const { version } = jest.requireActual<{ version: string }>('../package.json');

      expect(appController.getVersion()).toEqual(
        expect.objectContaining({
          name: 'di_pdf_backend',
          version,
          commit: '5e0c520',
          label: `${version}+5e0c520`,
          builtAt: '2026-12-13T15:00:00Z',
          node: process.version,
        }),
      );
    });

    it("falls back to Render's commit, then to unknown", () => {
      process.env = { ...env, GIT_COMMIT: '', RENDER_GIT_COMMIT: 'abcdef1234567' };
      expect(appController.getVersion().commit).toBe('abcdef1');

      process.env = { ...env, GIT_COMMIT: '', RENDER_GIT_COMMIT: '' };
      expect(appController.getVersion().commit).toBe('unknown');
    });
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toBe('Hello World!');
    });
  });
});
