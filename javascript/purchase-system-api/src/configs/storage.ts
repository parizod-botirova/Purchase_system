import { S3Client } from '@aws-sdk/client-s3';
import { env } from './env.js';

/** S3-compatible client (SeaweedFS in dev, an in-country S3 store in production). */
export function createS3(): S3Client {
  const e = env();
  return new S3Client({
    endpoint: e.STORAGE_ENDPOINT,
    region: e.STORAGE_REGION,
    forcePathStyle: true,
    credentials: {
      accessKeyId: e.STORAGE_ACCESS_KEY,
      secretAccessKey: e.STORAGE_SECRET_KEY,
    },
  });
}
