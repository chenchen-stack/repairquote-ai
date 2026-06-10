import type { FastifyInstance } from "fastify";
import { PRIVACY_POLICY_MD, TERMS_OF_SERVICE_MD } from "@repairquote/shared";

export async function legalRoutes(app: FastifyInstance) {
  // Public endpoints — also usable as the App Store "Privacy Policy URL".
  app.get("/legal/privacy", async () => ({ format: "markdown", content: PRIVACY_POLICY_MD }));
  app.get("/legal/terms", async () => ({ format: "markdown", content: TERMS_OF_SERVICE_MD }));
}
