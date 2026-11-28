export const FAVORITE_TARGET_TYPES = [
  'PROGRAM',
  'ORGANIZATION',
  'ALTERNANCE_OFFER',
  'SCHOLARSHIP',
] as const;
export type FavoriteTargetType = (typeof FAVORITE_TARGET_TYPES)[number];

export class FavoriteDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FavoriteDomainError';
  }
}

export function normalizeFavoriteTarget(
  targetType: unknown,
  targetId: unknown
): { targetType: FavoriteTargetType; targetId: string } {
  if (!FAVORITE_TARGET_TYPES.includes(targetType as FavoriteTargetType))
    throw new FavoriteDomainError('targetType is invalid.');
  if (typeof targetId !== 'string' || !targetId.trim())
    throw new FavoriteDomainError('targetId is required.');
  return {
    targetType: targetType as FavoriteTargetType,
    targetId: targetId.trim(),
  };
}
