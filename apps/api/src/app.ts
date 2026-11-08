import 'reflect-metadata';
import { Module, Catch, ExceptionFilter, ArgumentsHost, HttpException } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { ZodError } from 'zod';
import { Database } from './database';
import { AuthService, SessionGuard } from './auth';
import { GameService } from './game';
import { FileService } from './files';
import {
  AuthController,
  GameController,
  SupportController,
  AdminController,
  HealthController,
} from './controllers';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { projectRoot } from './paths';
@Catch()
class Errors implements ExceptionFilter {
  catch(error: any, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse();
    const code =
      error instanceof HttpException
        ? error.getStatus()
        : error instanceof ZodError
          ? 400
          : error?.code === 11000
            ? 409
            : error?.code === 'LIMIT_FILE_SIZE'
              ? 413
              : 500;
    const requestId = randomUUID();
    if (code >= 500)
      console.error(
        'request',
        requestId,
        error?.name,
        error?.message?.replace(/mongodb[^\s]*/g, '[database]'),
      );
    response.status(code).json({
      code,
      statusCode: code,
      message:
        error instanceof ZodError
          ? 'Dữ liệu chưa hợp lệ: ' +
            error.issues.map((i) => i.path.join('.') + ' ' + i.message).join('; ')
          : code === 409
            ? 'Dữ liệu đã tồn tại hoặc thao tác bị trùng.'
            : code >= 500
              ? 'Không thể xử lý lúc này. Hãy thử lại.'
              : error.message,
      requestId,
    });
  }
}
export async function createApp(
  uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/learnjp?replicaSet=rs0',
) {
  @Module({
    imports: [MongooseModule.forRoot(uri, { serverSelectionTimeoutMS: 10000 })],
    controllers: [
      AuthController,
      GameController,
      SupportController,
      AdminController,
      HealthController,
    ],
    providers: [Database, AuthService, SessionGuard, GameService, FileService],
  })
  class AppModule {}
  const app = await NestFactory.create(AppModule, {
    logger: process.env.NODE_ENV === 'test' ? false : ['log', 'error', 'warn'],
  });
  app.use(helmet());
  app.use(cookieParser());
  const origins = (
    process.env.WEB_ORIGIN ||
    (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173,http://127.0.0.1:5173')
  )
    .split(',')
    .filter(Boolean);
  app.enableCors({ origin: origins, credentials: true });
  app.use((req: any, res: any, next: any) => {
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      req.headers.origin &&
      !origins.includes(req.headers.origin)
    )
      return res.status(403).json({ message: 'Origin không được phép.' });
    next();
  });
  app.use(
    '/api/auth',
    rateLimit({
      windowMs: 15 * 60e3,
      limit: 50,
      skip: (req) => req.method === 'GET',
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );
  for (const route of ['/api/auth/login', '/api/auth/forgot'])
    app.use(
      route,
      rateLimit({
        windowMs: 15 * 60e3,
        limit: 5,
        skipSuccessfulRequests: true,
        keyGenerator: (req: any) => String(req.body?.email || '').toLowerCase(),
        validate: { keyGeneratorIpFallback: false },
        standardHeaders: true,
        legacyHeaders: false,
      }),
    );
  app.use(
    '/api',
    rateLimit({ windowMs: 60000, limit: 600, standardHeaders: true, legacyHeaders: false }),
  );
  app.useGlobalFilters(new Errors());
  await app.init();
  const db = app.get(Database);
  await db.init();
  const content = JSON.parse(
    await readFile(path.join(projectRoot, 'packages/shared/src/data/questions.json'), 'utf8'),
  );
  for (const q of content)
    await db.questions.updateOne(
      { _id: q.id },
      { $setOnInsert: { data: q, active: true } },
      { upsert: true },
    );
  const units = JSON.parse(
    await readFile(path.join(projectRoot, 'packages/shared/src/data/catalog.json'), 'utf8'),
  );
  await db.catalogs.updateOne(
    { _id: 'n5' },
    { $setOnInsert: { units, version: 1 } },
    { upsert: true },
  );
  return app;
}
