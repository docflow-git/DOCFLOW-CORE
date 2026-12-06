import { registerAs } from "@nestjs/config";

export default registerAs("storage", () => {
  const env = process.env.NODE_ENV ?? "development";
  return {
    driver: (process.env.STORAGE_DRIVER ?? "azure") as "azure" | "local",
    azure: {
      connectionString: process.env.AZURE_STORAGE_CONNECTION_STRING || undefined,
      container: process.env.AZURE_STORAGE_CONTAINER ?? "docflow",
      // "true" creates the container at startup when it is missing; "false" never does (it must already exist).
      // Not set: true outside production, false in production.
      createContainer: process.env.AZURE_STORAGE_CREATE_CONTAINER
        ? process.env.AZURE_STORAGE_CREATE_CONTAINER === "true"
        : env !== "production",
    },
    localDir: process.env.FILE_STORAGE_DIR || "storage",
    /** Public base URL of this API, used to build links to stored files (no trailing slash). */
    publicApiUrl: (process.env.PUBLIC_API_URL ?? `http://localhost:${process.env.PORT ?? 4100}/api`).replace(/\/+$/, ""),
  };
});
