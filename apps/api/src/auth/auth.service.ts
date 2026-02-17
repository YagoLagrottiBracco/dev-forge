import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';

@Injectable()
export class AuthService {
    constructor(
        private usersService: UsersService,
        private jwtService: JwtService
    ) { }

    async validateUser(email: string, pass: string): Promise<any> {
        const user = await this.usersService.findOne(email);
        if (user && await bcrypt.compare(pass, user.password)) {
            const { password, ...result } = user;
            return result;
        }
        return null;
    }

    async login(user: any) {
        const payload = { email: user.email, sub: user.id, role: user.role };
        return {
            access_token: this.jwtService.sign(payload),
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role
            }
        };
    }

    async register(data: Prisma.UserCreateInput) {
        const user = await this.usersService.create(data);
        return this.login(user);
    }

    async updateProfile(userId: string, data: { name?: string; email?: string }) {
        const user = await this.usersService.update(userId, data);
        return {
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role
            }
        };
    }

    async updatePassword(userId: string, currentPass: string, newPass: string) {
        const user = await this.usersService.findById(userId);
        if (!user || !(await bcrypt.compare(currentPass, user.password))) {
            throw new UnauthorizedException('Invalid current password');
        }
        await this.usersService.update(userId, { password: newPass });
        return { message: 'Password updated successfully' };
    }
}
