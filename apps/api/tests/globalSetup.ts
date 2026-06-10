import { execSync } from "node:child_process";

export default function setup() {
  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL = "file:./test.db";
  process.env.JWT_SECRET = "test-secret";
  process.env.VENDOR_PROVIDER = "mock";
  process.env.OUTREACH_MODE = "draft";
  process.env.ENABLE_LIVE_OUTREACH = "";

  execSync("npx prisma db push --schema prisma/schema.prisma --force-reset --skip-generate", {
    stdio: "inherit",
    env: { ...process.env },
  });
}
