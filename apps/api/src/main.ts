import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';
import { IoAdapter } from '@nestjs/platform-socket.io';

async function bootstrap() {
    const app = await NestFactory.create<NestFastifyApplication>(
        AppModule,
        new FastifyAdapter({ logger: true }),
    );

    // Enable CORS
    app.enableCors({
        origin: process.env.WEB_URL || 'http://localhost:3000',
        credentials: true,
    });

    // Global API prefix
    app.setGlobalPrefix('api');

    // WebSocket adapter
    app.useWebSocketAdapter(new IoAdapter(app));

    const port = process.env.API_PORT || 4000;
    await app.listen(port, '0.0.0.0');
    console.log(`🚀 DEV-FORGE API running on http://localhost:${port}`);
}

bootstrap();
