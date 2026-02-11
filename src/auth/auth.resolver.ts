import { Resolver, Mutation, Args } from '@nestjs/graphql';
import { AuthService } from './auth.service';
import { LoginInput } from './dto/login.input';
import { AuthPayload } from './dto/auth.payload';
import { UseInterceptors } from '@nestjs/common';
import { LoggingInterceptor } from 'src/common/interceptors/logging.interceptor';


@Resolver()
export class AuthResolver {
  constructor(private readonly authService: AuthService) {}

  @UseInterceptors(LoggingInterceptor)
  @Mutation(() => AuthPayload)
  login(@Args('loginInput') loginInput: LoginInput) {
    const { email, pass } = loginInput;
    return this.authService.login(email, pass);
  }
}
