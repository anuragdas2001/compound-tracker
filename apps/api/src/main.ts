import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';

const envCandidates = [
  path.join(process.cwd(), '.env'),
  path.join(process.cwd(), 'apps/api/.env'),
  path.join(__dirname, '.env'),
  path.join(__dirname, '..', '.env'),
  path.join(__dirname, '..', '..', '.env'),
  path.join(__dirname, '..', '..', 'packages/db/.env'),
];

for (const envPath of envCandidates) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
  }
}

import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express, { Express } from 'express';

import { AppModule } from './app.module';
import { AllExceptionsFilter } from './all-exceptions.filter';

let cachedServer: Express;

async function bootstrapServer(): Promise<Express> {
  if (!cachedServer) {
    const expressApp = express();
    const app = await NestFactory.create(
      AppModule,
      new ExpressAdapter(expressApp),
    );
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    app.enableCors({
      origin: process.env.FRONTEND_URL || true,
      credentials: true,
    });
    await app.init();
    cachedServer = expressApp;
  }
  return cachedServer;
}

export default async function handler(req: any, res: any) {
  try {
    const server = await bootstrapServer();
    return server(req, res);
  } catch (error: any) {
    console.error('Fatal initialization error in NestJS serverless handler:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        statusCode: 500,
        error: 'NestJS Initialization Error',
        message: error?.message || String(error),
        name: error?.name,
        stack: error?.stack,
      }),
    );
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = handler;
  module.exports.default = handler;
}

// Local standalone development without Vercel serverless environment
if (!process.env.VERCEL && process.env.NODE_ENV !== 'production') {
  async function localBootstrap() {
    const app = await NestFactory.create(AppModule);
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    app.enableCors({
      origin: process.env.FRONTEND_URL || true,
      credentials: true,
    });
    const port = process.env.PORT || 3000;
    await app.listen(port);
  }
  void localBootstrap();
}


