import type { FastifyInstance } from "fastify";

export async function createUserAndLogin(app: FastifyInstance, email: string) {
  const res = await app.inject({
    method: "POST",
    url: "/auth/signup",
    payload: { email, password: "Password123!", full_name: "Test User", phone: "+15125550000" },
  });
  if (res.statusCode !== 201) throw new Error(`signup failed: ${res.body}`);
  const body = res.json() as { token: string; user: { id: string } };
  return { token: body.token, userId: body.user.id, auth: { authorization: `Bearer ${body.token}` } };
}

export async function createProperty(app: FastifyInstance, auth: Record<string, string>) {
  const res = await app.inject({
    method: "POST",
    url: "/properties",
    headers: auth,
    payload: {
      property_name: "Test Rental",
      address_line1: "100 Main St",
      city: "Austin",
      state: "TX",
      zip: "78704",
      property_type: "rental",
    },
  });
  if (res.statusCode !== 201) throw new Error(`property create failed: ${res.body}`);
  return res.json() as { id: string };
}

export async function createRepairRequest(
  app: FastifyInstance,
  auth: Record<string, string>,
  propertyId: string
) {
  const res = await app.inject({
    method: "POST",
    url: "/repair-requests",
    headers: auth,
    payload: {
      property_id: propertyId,
      repair_category: "plumbing",
      problem_description: "Kitchen sink is leaking under the cabinet, water pools when running the faucet.",
      urgency: "high",
      preferred_time_windows: ["Friday afternoon", "Saturday morning"],
      flexible_schedule: false,
      budget_min: 100,
      budget_max: 400,
      contact_name: "Test User",
      contact_email: "test@example.com",
      contact_phone: "+15125550000",
      contact_preference: "sms",
    },
  });
  if (res.statusCode !== 201) throw new Error(`request create failed: ${res.body}`);
  return res.json() as { id: string; status: string };
}
