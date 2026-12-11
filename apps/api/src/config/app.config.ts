import { registerAs } from "@nestjs/config";

export default registerAs("app", () => {
  const env = process.env.NODE_ENV ?? "development";
  return {
    env,
    isProduction: env === "production",
    port: Number(process.env.PORT ?? 4100),
    globalPrefix: "api",
    bodyLimit: process.env.BODY_LIMIT ?? "1mb",
    corsOrigins: (process.env.CORS_ORIGINS ?? "http://localhost:3003,http://localhost:5182,http://localhost:5180,http://localhost:3010")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean),
  };
});