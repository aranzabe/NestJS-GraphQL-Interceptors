

# 1️⃣ Idea general (qué vamos a montar)

* `AuthModule`
* `AuthService` → valida email + pass contra `UsersService`
* `AuthResolver` → mutation `login`
* `LoginInput`
* `AuthPayload`
* `LoggingInterceptor` (o AuthInterceptor)

---

# 2️⃣ Schema GraphQL (auth)

Añade esto a tu schema:

```graphql
input LoginInput {
  email: String!
  pass: String!
}

type AuthPayload {
  user: User!
  token: String!
}

type Mutation {
  login(loginInput: LoginInput!): AuthPayload!
}
```

👉 **Nota**: reutilizamos `User`, no lo duplicamos.

---

# 3️⃣ DTOs de Auth

### `login.input.ts`

```ts
import { InputType, Field } from '@nestjs/graphql';

@InputType()
export class LoginInput {
  @Field()
  email: string;

  @Field()
  pass: string;
}
```

### `auth.payload.ts`

```ts
import { ObjectType, Field } from '@nestjs/graphql';
import { User } from '../../users/entities/user.entity';

@ObjectType()
export class AuthPayload {
  @Field(() => User)
  user: User;

  @Field()
  token: string;
}
```

---

# 4️⃣ AuthService

```ts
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
```

✔️ Simple
✔️ Didáctico
✔️ Perfecto para demo

---

# 5️⃣ AuthResolver

```ts
import { Resolver, Mutation, Args } from '@nestjs/graphql';
import { AuthService } from './auth.service';
import { LoginInput } from './dto/login.input';
import { AuthPayload } from './dto/auth.payload';

@Resolver()
export class AuthResolver {
  constructor(private readonly authService: AuthService) {}

  @Mutation(() => AuthPayload)
  login(@Args('loginInput') loginInput: LoginInput) {
    const { email, pass } = loginInput;
    return this.authService.login(email, pass);
  }
}
```

---

# 6️⃣ AuthModule

```ts
import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthResolver } from './auth.resolver';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [UsersModule],
  providers: [AuthService, AuthResolver],
})
export class AuthModule {}
```

Y **no olvides** importarlo en `AppModule`.

---

# 7️⃣ Interceptor (la parte divertida 😄)

### `logging.interceptor.ts`

Lo creamos con:
````
nest g interceptor common/interceptors/logging
````

El código tendrá:

```ts
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { GqlExecutionContext } from '@nestjs/graphql';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('GraphQLInterceptor');

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const gqlCtx = GqlExecutionContext.create(context);
    const info = gqlCtx.getInfo();
    const args = gqlCtx.getArgs();

    this.logger.log(
      `➡️ ${info.parentType.name}.${info.fieldName} | args: ${JSON.stringify(args)}`
    );

    const now = Date.now();

    return next.handle().pipe(
      tap(() =>
        this.logger.log(
          `⬅️ ${info.fieldName} completado en ${Date.now() - now}ms`
        ),
      ),
    );
  }
}
```

---

# 8️⃣ Usar el interceptor

### Global (para demo mola mucho):

```ts
app.useGlobalInterceptors(new LoggingInterceptor());
```

### O solo en login:

```ts
@UseInterceptors(LoggingInterceptor)
@Mutation(() => AuthPayload)
login(...) { ... }
```

---

# 9️⃣ Mutation de prueba

```graphql
mutation {
  login(loginInput: {
    email: "marta@example.com"
    pass: "1234"
  }) {
    token
    user {
      id
      name
      email
    }
  }
}
```


<hr style="border: 5px solid #281fa2; margin: 20px 0;">


## 1️⃣ ¿Qué hace nuestro interceptor?

Un **interceptor** es una especie de “middleware avanzado” que:

* Se ejecuta **antes y después** de que un resolver (o controlador) maneje la petición.
* Puede:

  * Transformar datos de entrada o salida
  * Medir tiempos
  * Registrar logs
  * Manejar errores o hacer caching
  * Modificar la respuesta

En NestJS + GraphQL, **los interceptors funcionan sobre resolvers**, no sobre endpoints HTTP directamente (aunque también pueden funcionar en controladores REST).

Para realizar este ejemplo hacemos:
```
nest g res auth 
````
Elegimos GraphQL pero que no nos haga el CRUD.


## 2️⃣ Qué hace el interceptor

```ts
intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
```

* `context` → información de la request (resolver, args, usuario, etc.)
* `next` → representa la ejecución del resolver (paso al siguiente en la cadena)

---

### 2a) Extraer info de GraphQL

```ts
const gqlCtx = GqlExecutionContext.create(context);
const info = gqlCtx.getInfo();
const args = gqlCtx.getArgs();
```

* `getInfo()` → devuelve metadata del resolver:

  * `parentType.name` → tipo GraphQL del resolver (ej. `Mutation` o `Query`)
  * `fieldName` → el nombre del campo/resolver (`login`, `createUser`, etc.)
* `getArgs()` → los argumentos que el cliente GraphQL pasó

---

### 2b) Log de entrada

```ts
this.logger.log(
  `➡️ ${info.parentType.name}.${info.fieldName} | args: ${JSON.stringify(args)}`
);
```

* Esto imprime **antes** de ejecutar el resolver:

  ```
  ➡️ Mutation.login | args: {"email":"marta@example.com","pass":"1234"}
  ```

---

### 2c) Medir tiempo y log de salida

```ts
const now = Date.now();

return next.handle().pipe(
  tap(() =>
    this.logger.log(
      `⬅️ ${info.fieldName} completado en ${Date.now() - now}ms`
    ),
  ),
);
```

* `next.handle()` → ejecuta el resolver
* `tap()` → se ejecuta **después** de que el resolver termina
* Calcula el tiempo de ejecución
* Imprime algo como:

  ```
  ⬅️ login completado en 12ms
  ```

---

## 3️⃣ Cuándo se ejecuta

* Cada vez que se llama un resolver **sobre el que se aplica el interceptor**:

  * Si lo aplicas global: se ejecuta para **todas las queries y mutations**
  * Si lo aplicas solo a `login`:

    * Antes de ejecutar `AuthResolver.login` → log de entrada
    * Después de ejecutar `login` → log de salida + tiempo

---

## 4️⃣ Ejemplo de flujo

Supongamos que el cliente hace:

```graphql
mutation {
  login(loginInput: { email: "marta@example.com", pass: "1234" }) {
    token
    user { id name email }
  }
}
```

**Logs generados:**

```
➡️ Mutation.login | args: {"loginInput":{"email":"marta@example.com","pass":"1234"}}
⬅️ login completado en 8ms
```

---

### ✅ Resumen

* **Antes del resolver** → log de qué resolver se llama y con qué args.
* **Después del resolver** → log de que terminó y cuánto tardó.
* Perfecto para **debug, profiling o auditoría**.
* No modifica los datos, solo observa y registra.

