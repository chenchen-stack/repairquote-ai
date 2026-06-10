import { buildApp } from "./app";
import { env } from "./env";
import { getLLMProviderInfo } from "./services/llm";

async function main() {
  const app = await buildApp();
  await app.listen({ port: env.PORT, host: env.HOST });
  const llm = getLLMProviderInfo();
  app.log.info(`RepairQuote API ready on http://localhost:${env.PORT}`);
  app.log.info(`LLM: ${llm.provider} (${llm.model}) | Vendor: ${env.VENDOR_PROVIDER} | Outreach: ${env.OUTREACH_MODE}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
