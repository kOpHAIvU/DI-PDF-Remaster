import { Provider, Type } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';

/** Empty stand-in for a Mongoose model, for specs that only build the provider. */
export const mockModel = (name: string): Provider => ({ provide: getModelToken(name), useValue: {} });

/** Empty stand-in for any other injection token (`'REDIS_CLIENT'`, a service class, …). */
export const mockProvider = (token: string | Type): Provider => ({ provide: token, useValue: {} });
