import { Module } from '@nestjs/common';
import { S3ObjectStorage } from './s3-object-storage.js';
import { OBJECT_STORAGE } from './storage-contract.js';

@Module({
  providers: [
    S3ObjectStorage,
    { provide: OBJECT_STORAGE, useExisting: S3ObjectStorage },
  ],
  exports: [OBJECT_STORAGE, S3ObjectStorage],
})
export class StorageModule {}
