import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { ROLES_KEY } from '../decorators/roles.decorator.js';

/**
 * Role guard for privileged routes. It expects JwtAuthGuard to have run first
 * and to have attached the verified account's role to req.user.
 *
 * A role mismatch is 403; a missing user is 401 because the authentication
 * guard was not applied or did not succeed. Routes without @Roles metadata are
 * unaffected, so adding this class changes no current behaviour.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()]
    );

    if (!required || required.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as { role?: Role } | undefined;

    if (!user) {
      throw new UnauthorizedException('Invalid credentials.');
    }

    if (!user.role || !required.includes(user.role)) {
      throw new ForbiddenException('Insufficient role.');
    }

    return true;
  }
}
