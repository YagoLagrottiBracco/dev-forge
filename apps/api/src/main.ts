import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';

async function bootstrap() {
    const app = await NestFactory.create<NestFastifyApplication>(
        AppModule,
        new FastifyAdapter({ logger: true }),
    );

    // Register raw body parsing for Stripe webhooks
    await app.register(import('fastify-raw-body'), {
        field: 'rawBody', // attach raw body to req.rawBody
        global: false, // only for routes that need it? or true? better true for simplicity if we can filter by route, but global is easier to start
        encoding: 'utf8', // Stripe needs buffer? actually verify signature needs buffer. 
        runFirst: true,
        routes: ['/payment/webhook'],
    });

    // Enable CORS
    app.enableCors({
        origin: process.env.WEB_URL || 'http://localhost:3000',
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        credentials: true,
    });

    // Global API prefix
    app.setGlobalPrefix('api');

    // Global exception filter — friendly error responses
    app.useGlobalFilters(new GlobalExceptionFilter());

    // WebSocket adapter
    app.useWebSocketAdapter(new IoAdapter(app));

    const port = process.env.API_PORT || 4000;
    await app.listen(port, '0.0.0.0');
    console.log(`🚀 DEV-FORGE API running on http://localhost:${port}`);
}

bootstrap();
