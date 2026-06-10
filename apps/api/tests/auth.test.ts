import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { createUserAndLogin, createProperty, createRepairRequest } from "./helpers";

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildApp();
  await app.ready();
});
afterAll(async () => {
  await app.close();
});

describe("auth", () => {
  it("signs up, logs in, fetches /me", async () => {
    const signup = await app.inject({
      method: "POST", url: "/auth/signup",
      payload: { email: "auth1@test.com", password: "Password123!", full_name: "Auth One" },
    });
    expect(signup.statusCode).toBe(201);
    expect(signup.json().token).toBeTruthy();

    const login = await app.inject({
      method: "POST", url: "/auth/login",
      payload: { email: "auth1@test.com", password: "Password123!" },
    });
    expect(login.statusCode).toBe(200);

    const me = await app.inject({
      method: "GET", url: "/me",
      headers: { authorization: `Bearer ${login.json().token}` },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json().email).toBe("auth1@test.com");
  });

  it("rejects duplicate email and wrong password", async () => {
    await createUserAndLogin(app, "auth2@test.com");
    const dup = await app.inject({
      method: "POST", url: "/auth/signup",
      payload: { email: "auth2@test.com", password: "Password123!", full_name: "Dup" },
    });
    expect(dup.statusCode).toBe(400);

    const bad = await app.inject({
      method: "POST", url: "/auth/login",
      payload: { email: "auth2@test.com", password: "WrongPass1!" },
    });
    expect(bad.statusCode).toBe(401);
  });

  it("rejects weak passwords and missing tokens", async () => {
    const weak = await app.inject({
      method: "POST", url: "/auth/signup",
      payload: { email: "weak@test.com", password: "short", full_name: "Weak" },
    });
    expect(weak.statusCode).toBe(400);

    const noToken = await app.inject({ method: "GET", url: "/me" });
    expect(noToken.statusCode).toBe(401);
  });
});

describe("delete account", () => {
  it("requires DELETE confirmation, then anonymizes and blocks further access", async () => {
    const { auth } = await createUserAndLogin(app, "deleteme@test.com");
    const property = await createProperty(app, auth);
    await createRepairRequest(app, auth, property.id);

    const noConfirm = await app.inject({
      method: "DELETE", url: "/me", headers: auth, payload: { confirmation: "nope" },
    });
    expect(noConfirm.statusCode).toBe(400);

    const del = await app.inject({
      method: "DELETE", url: "/me", headers: auth, payload: { confirmation: "DELETE" },
    });
    expect(del.statusCode).toBe(200);

    // Token must no longer work because the account is anonymized.
    const after = await app.inject({ method: "GET", url: "/me", headers: auth });
    expect(after.statusCode).toBe(401);

    // Login must fail too.
    const login = await app.inject({
      method: "POST", url: "/auth/login",
      payload: { email: "deleteme@test.com", password: "Password123!" },
    });
    expect(login.statusCode).toBe(401);
  });
});
