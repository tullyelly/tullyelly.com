import { lstat, realpath } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { loadSharedConfigFiles } from "@smithy/core/config";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const bucket = "tullyelly-media";

export async function openStore(home = homedir()) {
  try {
    const filepath = join(home, ".aws", bucket);
    const stat = await lstat(filepath);
    if (
      !stat.isFile() ||
      stat.uid !== process.getuid() ||
      stat.mode & 0o077 ||
      (await realpath(filepath)) !== filepath
    )
      throw new Error();
    const { credentialsFile } = await loadSharedConfigFiles({
      filepath,
      configFilepath: "/dev/null",
      ignoreCache: true,
    });
    const {
      aws_account_id: account,
      aws_access_key_id: accessKeyId,
      aws_secret_access_key: secretAccessKey,
    } = credentialsFile[bucket];
    if (!/^[a-f0-9]{32}$/i.test(account) || !accessKeyId || !secretAccessKey)
      throw new Error();
    const client = new S3Client({
      credentials: { accessKeyId, secretAccessKey },
      region: "auto",
      endpoint: "https://" + account + ".r2.cloudflarestorage.com",
      forcePathStyle: true,
      maxAttempts: 1,
      requestChecksumCalculation: "WHEN_REQUIRED",
    });
    return async (key, body) => {
      try {
        await client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: body,
            ContentType: "image/webp",
            IfNoneMatch: "*",
          }),
          { abortSignal: AbortSignal.timeout(60000) },
        );
      } catch (error) {
        // A concurrent write must pass the same public verification as ours.
        if (error?.$metadata?.httpStatusCode !== 412)
          throw new Error(
            "Conditional R2 upload failed for " +
              key +
              ". Check access and connectivity, then preview again.",
          );
      }
    };
  } catch {
    throw new Error(
      "Check the private WSL tullyelly-media profile and permissions (docs/images.md).",
    );
  }
}
