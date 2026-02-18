import { Injectable, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { User, Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
    constructor(private prisma: PrismaService) { }

    async findOne(email: string): Promise<User | null> {
        return this.prisma.user.findUnique({
            where: { email },
        });
    }

    async findById(id: string): Promise<User | null> {
        return this.prisma.user.findUnique({
            where: { id },
        });
    }

    async create(data: Prisma.UserCreateInput): Promise<User> {
        const hashedPassword = await bcrypt.hash(data.password, 10);
        try {
            return await this.prisma.user.create({
                data: {
                    ...data,
                    password: hashedPassword,
                    // Create default subscription on signup
                    subscription: {
                        create: {
                            // Default values handled by schema
                        }
                    }
                },
            });
        } catch (error: any) {
            if (error?.code === 'P2002') {
                const target = (error.meta?.target as string[])?.join(', ') || 'field';
                throw new ConflictException(
                    `An account with this ${target} already exists. Please try logging in instead.`
                );
            }
            throw error;
        }
    }

    async update(id: string, data: Prisma.UserUpdateInput): Promise<User> {
        if (data.password && typeof data.password === 'string') {
            data.password = await bcrypt.hash(data.password, 10);
        }
        return this.prisma.user.update({
            where: { id },
            data
        });
    }
}
