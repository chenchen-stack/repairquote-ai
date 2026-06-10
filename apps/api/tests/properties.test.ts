import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { createUserAndLogin } from "./helpers";

let app: FastifyInstance;
let auth: Record<string, string>;

beforeAll(async () => {
  app = await buildApp();
  await app.ready();
  ({ auth } = await createUserAndLogin(app, "props@test.com"));
});
afterAll(async () => {
  await app.close();
});

describe("property CRUD", () => {
  it("creates, reads, updates and deletes a property", async () => {
    const create = await app.inject({
      method: "POST", url: "/properties", headers: auth,
      payload: {
        property_name: "My Rental", address_line1: "1 Elm St", city: "Austin",
        state: "tx", zip: "78701", property_type: "rental",
      },
    });
    expect(create.statusCode).toBe(201);
    const prop = create.json();
    expect(prop.state).toBe("TX");
    expect(prop.is_default).toBe(true); // first property auto-default

    const list = await app.inject({ method: "GET", url: "/properties", headers: auth });
    expect(list.json().length).toBe(1);

    const patch = await app.inject({
      method: "PATCH", url: `/properties/${prop.id}`, headers: auth,
      payload: { notes: "Updated note" },
    });
    expect(patch.statusCode).toBe(200);
    expect(patch.json().notes).toBe("Updated note");

    const del = await app.inject({ method: "DELETE", url: `/properties/${prop.id}`, headers: auth });
    expect(del.statusCode).toBe(200);

    const after = await app.inject({ method: "GET", url: `/properties/${prop.id}`, headers: auth });
    expect(after.statusCode).toBe(404);
  });

  it("does not leak properties across users", async () => {
    const { auth: otherAuth } = await createUserAndLogin(app, "props2@test.com");
    const create = await app.inject({
      method: "POST", url: "/properties", headers: auth,
      payload: {
        property_name: "Private", address_line1: "2 Oak St", city: "Austin",
        state: "TX", zip: "78702", property_type: "condo",
      },
    });
    const id = create.json().id;
    const stolen = await app.inject({ method: "GET", url: `/properties/${id}`, headers: otherAuth });
    expect(stolen.statusCode).toBe(404);
  });
});
