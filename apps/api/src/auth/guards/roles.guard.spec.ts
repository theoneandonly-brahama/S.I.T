import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import { RolesGuard } from './roles.guard.js';

class PrivilegedController {
  handle() {}
}

class OpenController {
  handle() {}
}

Reflect.defineMetadata(
  ROLES_KEY,
  [Role.SUB_ADMINISTRATOR, Role.PLATFORM_STAFF],
  PrivilegedController.prototype.handle
);

function contextFor(
  controller: typeof PrivilegedController | typeof OpenController,
  user?: { role?: Role }
): ExecutionContext {
  return {
    getHandler: () => controller.prototype.handle,
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it('allows a role listed on the route', () => {
    const context = contextFor(PrivilegedController, {
      role: Role.SUB_ADMINISTRATOR,
    });
    expect(guard.canActivate(context)).toBe(true);
  });

  it('refuses a role that is not listed with 403', () => {
    const context = contextFor(PrivilegedController, { role: Role.STUDENT });
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('refuses a missing user with 401', () => {
    expect(() => guard.canActivate(contextFor(PrivilegedController))).toThrow(
      UnauthorizedException
    );
  });

  it('allows routes without role metadata', () => {
    expect(guard.canActivate(contextFor(OpenController))).toBe(true);
  });
});
