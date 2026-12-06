import { Inject, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigType } from "@nestjs/config";
import { ContainerClient, BlobServiceClient } from "@azure/storage-blob";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import storageConfig from "../../config/storage.config";

export interface StoredFile {
  body: Buffer;
  contentType: string;
}

/** Stores files in Azure Blob Storage (STORAGE_DRIVER=azure) or on local disk (STORAGE_DRIVER=local). */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly log = new Logger(StorageService.name);
  private container?: ContainerClient;

  constructor(@Inject(storageConfig.KEY) private readonly cfg: ConfigType<typeof storageConfig>) {}

  async onModuleInit() {
    if (this.cfg.driver !== "azure") return;
    if (!this.cfg.azure.connectionString) {
      throw new Error("STORAGE_DRIVER=azure needs AZURE_STORAGE_CONNECTION_STRING");
    }
    this.container = BlobServiceClient.fromConnectionString(this.cfg.azure.connectionString).getContainerClient(this.cfg.azure.container);
    if (this.cfg.azure.createContainer) await this.container.createIfNotExists();
    this.log.log(`Using Azure container "${this.cfg.azure.container}"`);
  }

  get publicApiUrl() {
    return this.cfg.publicApiUrl;
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    if (this.container) {
      await this.container.getBlockBlobClient(key).uploadData(body, { blobHTTPHeaders: { blobContentType: contentType } });
      return;
    }
    const path = this.localPath(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, body);
  }

  /** Returns null when the file does not exist. */
  async get(key: string): Promise<StoredFile | null> {
    if (this.container) {
      const blob = this.container.getBlockBlobClient(key);
      if (!(await blob.exists())) return null;
      const [body, props] = await Promise.all([blob.downloadToBuffer(), blob.getProperties()]);
      return { body, contentType: props.contentType ?? "application/octet-stream" };
    }
    try {
      const body = await readFile(this.localPath(key));
      return { body, contentType: key.endsWith(".png") ? "image/png" : key.endsWith(".webp") ? "image/webp" : "image/jpeg" };
    } catch {
      return null;
    }
  }

  private localPath(key: string) {
    const root = resolve(this.cfg.localDir);
    const path = resolve(join(root, key));
    if (!path.startsWith(root + sep)) throw new Error("Invalid storage key");
    return path;
  }
}
