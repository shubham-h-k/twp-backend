import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../app";
import { createTestUser, loginAs } from "./helpers";
import { Organization, User } from "../models";
import { ROLE } from "../constants/roles";

describe("User routes", () => {
  it("ignores role and organization from the request", async () => {
    const org = await Organization.create({ name: "AD Tech" });
    const { token } = await loginAs({
      role: ROLE.ORG_STAFF,
      organization: org._id,
    });

    const otherOrg = await Organization.create({ name: "GH Tech" });

    const res = await request(app)
      .post("/api/v1/users")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Test 2",
        email: "a@b.com",
        password: "random-password",
        role: "caseworker",
        organization: otherOrg._id,
      });

    expect(res.status).toBe(201);

    const staff = await User.findById(res.body.staffId);
    if (!staff) {
      throw new Error("Unable to create user");
    }

    expect(staff.role).toEqual("org_staff");
    expect(staff.organization).toEqual(org._id);
  });

  it("rejects caseworker request", async () => {
    const { token } = await loginAs({ role: "caseworker" });

    const res = await request(app)
      .post("/api/v1/users")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Test 2",
        email: "a@b.com",
        password: "random-password",
      });

    expect(res.status).toBe(403);
    expect(res.body.message).toBe("Not permitted");

    const created = await User.findOne({ email: "a@b.com" });
    expect(created).toBeNull();
  });

  it("rejects user without a token", async () => {
    const res = await request(app).post("/api/v1/users").send({
      name: "Test 2",
      email: "a@b.com",
      password: "random-password",
    });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe("Unauthorized");

    const created = await User.findOne({ email: "a@b.com" });
    expect(created).toBeNull();
  });

  it("rejects duplicate email", async () => {
    await createTestUser();
    const { token } = await loginAs({ email: "test2@test.com" });

    const res = await request(app)
      .post("/api/v1/users")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Test 2",
        email: "test@test.com",
        password: "random-password",
      });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe("Email already registered");
  });

  it("does not return the password in the response", async () => {
    const { token } = await loginAs();

    const res = await request(app)
      .post("/api/v1/users")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Test 2",
        email: "test2@test.com",
        password: "random-password",
      });

    expect(res.status).toBe(201);
    expect(res.body.message).toBe("Organization Staff created");
    expect(JSON.stringify(res.body)).not.toContain("password");
  });

  it("stores the password as a hash", async () => {
    const { token } = await loginAs();

    await request(app)
      .post("/api/v1/users")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Test 2",
        email: "test2@test.com",
        password: "random-password",
      });

    const saved = await User.findOne({ email: "test2@test.com" }).select(
      "+password",
    );
    expect(saved?.password).toBeDefined();
    expect(saved?.password).not.toBe("random-password");
  });

  it.each(["name", "email", "password"])(
    "returns 400 when %s is missing",
    async (field) => {
      const { token } = await loginAs();

      const body: Record<string, string> = {
        name: "Test 2",
        email: "test2@test.com",
        password: "random-password",
      };
      delete body[field];

      const res = await request(app)
        .post("/api/v1/users")
        .set("Authorization", `Bearer ${token}`)
        .send(body);

      expect(res.status).toBe(400);
    },
  );
});
