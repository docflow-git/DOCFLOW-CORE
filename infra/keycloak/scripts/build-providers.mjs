// Builds everything Keycloak loads from its providers folder and copies it to infra/keycloak/providers
// (mounted at /opt/keycloak/providers by infra/docker-compose.yml):
//   1. the DocFlow login theme (Keycloakify)            -> docflow-theme.jar
//   2. the email code extension (Maven, Java 21)        -> docflow-email-otp.jar
// Usage (repo root):  pnpm build:keycloak            (both)
//                     pnpm build:keycloak --otp-only  (extension only, skips the theme)
// Needs Maven on the PATH and a JDK 21+. The extension is built with JDK 21+ even when JAVA_HOME points at an older JDK:
// the script looks for one (JAVA_HOME, then the usual install folders) and uses it for Maven only.
// Stop Keycloak first on Windows: a running container keeps the jars locked.
import { execSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const providers = join(root, "infra/keycloak/providers");
const otpOnly = process.argv.includes("--otp-only");
const run = (cmd, cwd = root, env = process.env) => {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { cwd, stdio: "inherit", shell: true, env });
};

const MIN_JAVA = 21;
const isWin = process.platform === "win32";

/** Major version of the JDK in `home` (0 when it is not a JDK). */
function javaMajor(home) {
  const java = join(home, "bin", isWin ? "java.exe" : "java");
  if (!existsSync(java)) return 0;
  // java -version prints to stderr.
  const r = spawnSync(java, ["-version"], { encoding: "utf8" });
  return parseVersion(`${r.stderr ?? ""}${r.stdout ?? ""}`);
}
function parseVersion(text) {
  const m = /version "(\d+)(?:\.(\d+))?/.exec(text);
  if (!m) return 0;
  return m[1] === "1" ? Number(m[2]) : Number(m[1]); // "1.8" -> 8
}

/** A JDK 21+ home: JAVA_HOME if new enough, else the newest one found in the usual install folders. */
function findJdk() {
  if (process.env.JAVA_HOME && javaMajor(process.env.JAVA_HOME) >= MIN_JAVA) return process.env.JAVA_HOME;
  const roots = isWin
    ? ["Eclipse Adoptium", "Microsoft", "Java", "Zulu", "Amazon Corretto", "BellSoft"].map(d => join(process.env.ProgramFiles ?? "C:\\Program Files", d))
    : process.platform === "darwin"
      ? ["/Library/Java/JavaVirtualMachines"]
      : ["/usr/lib/jvm"];
  const found = [];
  for (const r of roots) {
    if (!existsSync(r)) continue;
    for (const d of readdirSync(r)) {
      const home = process.platform === "darwin" ? join(r, d, "Contents", "Home") : join(r, d);
      const v = javaMajor(home);
      if (v >= MIN_JAVA) found.push({ home, v });
    }
  }
  found.sort((a, b) => b.v - a.v);
  return found[0]?.home;
}

mkdirSync(providers, { recursive: true });

if (!otpOnly) {
  run("pnpm --filter @docflow/accounts build-keycloak-theme");
  const themeDir = join(root, "apps/accounts/dist_keycloak");
  for (const f of readdirSync(themeDir).filter(f => f.endsWith(".jar"))) copyFileSync(join(themeDir, f), join(providers, f));
}

const jdk = findJdk();
if (!jdk) {
  console.error(`\nThe email code extension needs JDK ${MIN_JAVA} or newer (Keycloak 26 runs on Java 21).`);
  console.error(`JAVA_HOME is ${process.env.JAVA_HOME ?? "not set"}. Install JDK 21 (Windows: winget install EclipseAdoptium.Temurin.21.JDK) and run again.`);
  process.exit(1);
}
if (jdk !== process.env.JAVA_HOME) console.log(`\nJAVA_HOME (${process.env.JAVA_HOME ?? "not set"}) is older than ${MIN_JAVA}; using ${jdk} for the extension.`);
const pathKey = Object.keys(process.env).find(k => k.toUpperCase() === "PATH") ?? "PATH";
const mvnEnv = { ...process.env, JAVA_HOME: jdk, [pathKey]: `${join(jdk, "bin")}${isWin ? ";" : ":"}${process.env[pathKey] ?? ""}` };
// "clean": classes left by a build with another JDK must not be reused.
run("mvn -B -q clean package", join(root, "infra/keycloak/extensions/email-otp"), mvnEnv);
const otpJar = join(root, "infra/keycloak/extensions/email-otp/target/docflow-email-otp.jar");
if (!existsSync(otpJar)) throw new Error(`missing ${otpJar}`);
copyFileSync(otpJar, join(providers, "docflow-email-otp.jar"));

console.log(`\nProviders ready in ${providers}:\n  ${readdirSync(providers).filter(f => f.endsWith(".jar")).join("\n  ")}`);
console.log("Restart Keycloak to load them: docker compose -f infra/docker-compose.yml up -d --force-recreate keycloak");
