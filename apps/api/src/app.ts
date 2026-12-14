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
import { ExplainService } from './explain';
import { AuthController } from './controllers/auth.controller';
import { GameController } from './controllers/game.controller';
import { AdminController } from './controllers/admin.controller';
import { HealthController } from './controllers/health.controller';
import { SupportController } from './controllers/support.controller';
import { SchoolVisitsController } from './controllers/school-visits.controller';
import { RankedController } from './controllers/ranked.controller';
import { RankedService } from './ranked/ranked.service';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { projectRoot } from './paths';
import { webOrigins } from './config/web-origins';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Request, Response, NextFunction } from 'express';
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
    imports: [
      MongooseModule.forRoot(uri, {
        serverSelectionTimeoutMS: 10000,
        // Atlas URIs without a database otherwise select the shared `test` database.
        dbName:
          process.env.NODE_ENV === 'production'
            ? process.env.MONGODB_DB_NAME || 'learnjp'
            : undefined,
      }),
    ],
    controllers: [
      AuthController,
      GameController,
      SupportController,
      AdminController,
      HealthController,
      SchoolVisitsController,
      RankedController,
    ],
    providers: [
      Database,
      AuthService,
      SessionGuard,
      GameService,
      FileService,
      RankedService,
      ExplainService,
    ],
  })
  class AppModule {}
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: process.env.NODE_ENV === 'test' ? false : ['log', 'error', 'warn'],
  });
  // Only enable behind the single Caddy hop that replaces X-Forwarded-For.
  if (process.env.TRUST_CADDY === '1') app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cookieParser());
  const origins = webOrigins();
  app.enableCors({ origin: origins, credentials: true });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      req.headers.origin &&
      !origins.includes(req.headers.origin)
    )
      return res.status(403).json({ message: 'Origin không được phép.' });
    next();
  });
  app.use(
    '/api',
    rateLimit({
      windowMs: 60000,
      limit: 4800,
      keyGenerator: () => 'all',
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );
  app.use(
    '/api/auth',
    rateLimit({
      windowMs: 15 * 60e3,
      limit: 150,
      skipSuccessfulRequests: true,
      skip: (req) => req.method === 'GET' || req.path === '/logout',
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );
  app.use(
    ['/api/auth/reset', '/api/auth/forgot', '/api/auth/password'],
    rateLimit({
      windowMs: 15 * 60e3,
      limit: 50,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );
  app.use(
    '/api/auth/register',
    rateLimit({
      windowMs: 15 * 60e3,
      limit: 150,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );
  app.useBodyParser('json');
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
  app.useGlobalFilters(new Errors());
  await app.init();
  const db = app.get(Database);
  await db.init();
  const content = JSON.parse(
    await readFile(path.join(projectRoot, 'packages/shared/src/data/questions.json'), 'utf8'),
  );
  if (content.length) {
    await db.questions.bulkWrite(
      content.map((question: { id: string }) => ({
        updateOne: {
          filter: { _id: question.id },
          update: { $setOnInsert: { data: question, active: true } },
          upsert: true,
        },
      })),
    );
  }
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
