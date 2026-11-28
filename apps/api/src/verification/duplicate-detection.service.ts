import { Inject, Injectable } from '@nestjs/common';
import type {
  DuplicateSeverity,
  UploadPurpose,
  VerificationEvidenceSlot,
} from '@prisma/client';
import {
  UploadService,
  type OwnedUploadReference,
} from '../upload/upload.service.js';

/**
 * The slot determines which upload purpose may fill it. Keeping this map in
 * one place prevents a request from comparing identity bytes with diploma
 * bytes.
 */
export const VERIFICATION_PURPOSE_BY_SLOT: Readonly<
  Record<VerificationEvidenceSlot, UploadPurpose>
> = {
  IDENTITY: 'VERIFICATION_IDENTITY',
  DIPLOMA: 'VERIFICATION_DIPLOMA',
};

export interface DetectedDuplicateFlag {
  slot: VerificationEvidenceSlot;
  severity: DuplicateSeverity;
  matchedUploadId: string;
  createdAt: Date;
}

/**
 * Produces advisory duplicate flags from upload metadata only.
 *
 * Comparison is same-slot and cross-account: a checksum reused anywhere in
 * the same purpose is reported. The current upload is excluded by the upload
 * query. No request state, attempt count or submission outcome is changed.
 */
@Injectable()
export class DuplicateDetectionService {
  constructor(@Inject(UploadService) private readonly uploads: UploadService) {}

  async detect(
    owned: readonly OwnedUploadReference[]
  ): Promise<DetectedDuplicateFlag[]> {
    const flags: DetectedDuplicateFlag[] = [];

    for (const slot of Object.keys(
      VERIFICATION_PURPOSE_BY_SLOT
    ) as VerificationEvidenceSlot[]) {
      const reference = owned.find(
        (upload) => upload.purpose === VERIFICATION_PURPOSE_BY_SLOT[slot]
      );
      if (!reference?.checksum) {
        continue;
      }

      const candidates = await this.uploads.findChecksumsByPurpose(
        reference.purpose,
        reference.id
      );

      for (const candidate of candidates) {
        if (candidate.checksum === reference.checksum) {
          flags.push({
            slot,
            severity: 'WARNING',
            matchedUploadId: candidate.id,
            createdAt: new Date(),
          });
        }
      }
    }

    return flags;
  }
}
