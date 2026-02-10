import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersService } from '../users/users.service';

@Injectable()
export class AuthService {
  constructor(private readonly usersService: UsersService) {}

  login(email: string, pass: string) {
    const user = this.usersService
      .findAll()
      .find(u => u.email === email);

    if (!user || user.pass !== pass) {
      throw new UnauthorizedException('Credenciales incorrectas');
    }

    // Token fake para demo
    const token = `fake-token-${user.id}-${Date.now()}`;

    return {
      user,
      token,
    };
  }
}
