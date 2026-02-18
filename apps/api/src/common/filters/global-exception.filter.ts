import {
    ExceptionFilter,
    Catch,
    ArgumentsHost,
    HttpException,
    HttpStatus,
    Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Global exception filter that intercepts Prisma errors and other
 * unhandled exceptions, returning user-friendly JSON responses.
 */
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
    private readonly logger = new Logger(GlobalExceptionFilter.name);

    catch(exception: unknown, host: ArgumentsHost) {
        const ctx = host.switchToHttp();
        const reply = ctx.getResponse();

        let status = HttpStatus.INTERNAL_SERVER_ERROR;
        let message = 'An unexpected error occurred. Please try again later.';
        let error = 'Internal Server Error';

        // ──────── Prisma Known Request Errors ────────
        if (exception instanceof Prisma.PrismaClientKnownRequestError) {
            const prismaError = exception;

            switch (prismaError.code) {
                case 'P2002': {
                    // Unique constraint violation
                    const target = (prismaError.meta?.target as string[])?.join(', ') || 'field';
                    status = HttpStatus.CONFLICT;
                    error = 'Conflict';
                    message = `A record with this ${target} already exists.`;
                    break;
                }
                case 'P2003': {
                    // Foreign key constraint failure
                    status = HttpStatus.BAD_REQUEST;
                    error = 'Bad Request';
                    message = 'The referenced record does not exist.';
                    break;
                }
                case 'P2025': {
                    // Record not found
                    status = HttpStatus.NOT_FOUND;
                    error = 'Not Found';
                    message = 'The requested record was not found.';
                    break;
                }
                case 'P2014': {
                    // Required relation violation
                    status = HttpStatus.BAD_REQUEST;
                    error = 'Bad Request';
                    message = 'This operation would violate a required relationship.';
                    break;
                }
                default: {
                    status = HttpStatus.BAD_REQUEST;
                    error = 'Bad Request';
                    message = `Database error: ${prismaError.message.split('\n').pop()?.trim() || prismaError.code}`;
                }
            }

            this.logger.warn(`Prisma ${prismaError.code}: ${message}`, prismaError.meta);
        }

        // ──────── Prisma Validation Errors ────────
        else if (exception instanceof Prisma.PrismaClientValidationError) {
            status = HttpStatus.BAD_REQUEST;
            error = 'Validation Error';
            message = 'Invalid data provided. Please check your request and try again.';
            this.logger.warn('Prisma validation error', exception.message);
        }

        // ──────── NestJS HTTP Exceptions ────────
        else if (exception instanceof HttpException) {
            status = exception.getStatus();
            const response = exception.getResponse();
            if (typeof response === 'string') {
                message = response;
            } else if (typeof response === 'object' && response !== null) {
                message = (response as any).message || message;
                error = (response as any).error || error;
            }
        }

        // ──────── Generic Errors ────────
        else if (exception instanceof Error) {
            this.logger.error(`Unhandled error: ${exception.message}`, exception.stack);
            message = exception.message || message;
        }

        // Ensure message is always a string for consistency
        if (Array.isArray(message)) {
            message = message.join('. ');
        }

        reply.status(status).send({
            statusCode: status,
            error,
            message,
            timestamp: new Date().toISOString(),
        });
    }
}
