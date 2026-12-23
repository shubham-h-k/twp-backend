import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../app";
import { validUser } from "./fixtures";
import { AUTH } from "./constants";
import { createTestUser, loginAs } from "./helpers";

describe("Auth routes", () => {
  it("rejects login with missing fields", async () => {
    const res = await request(app)
      .post(`${AUTH}/login`)
      .send({ email: "a@b.com" });
    expect(res.status).toBe(400);
  });

  it("returns identical response for unknown email or wrong password", async () => {
    // unknown email and wrong password must be indistinguishable (same status, same body),
    // otherwise the API reveals which emails are registered (user enumeration)
    await createTestUser();

    const correctCredentials = await request(app)
      .post(`${AUTH}/login`)
      .send({ email: validUser.email, password: validUser.password });

    const wrongPassword = await request(app)
      .post(`${AUTH}/login`)
      .send({ email: validUser.email, password: "whatever123" });

    const unknownEmail = await request(app)
      .post(`${AUTH}/login`)
      .send({ email: "nobody@nowhere.com", password: validUser.password });

    expect(correctCredentials.status).toBe(200);
    expect(correctCredentials.body.message).toBe("Login successful");

    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body.message).toBe("Invalid email or password");

    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body.message).toBe("Invalid email or password");

    expect(wrongPassword.status).toBe(unknownEmail.status);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  it("logs in with correct credentials and returns a token", async () => {
    // first create the user
    await createTestUser();

    // ...then log in as them
    const res = await request(app)
      .post(`${AUTH}/login`)
      .send({ email: validUser.email, password: validUser.password });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  it("rejects /me with no token", async () => {
    const res = await request(app).get(`${AUTH}/me`);
    expect(res.status).toBe(401);
  });

  it("rejects /me with an invalid token", async () => {
    const res = await request(app)
      .get(`${AUTH}/me`)
      .set("Authorization", "Bearer garbage");
    expect(res.status).toBe(401);
  });

  it("returns user data on /me with a valid token", async () => {
    const { token } = await loginAs();
    const res = await request(app)
      .get(`${AUTH}/me`)
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe("org_staff");
  });

  it("has no public signup route", async () => {
    // users must never be able to create their own account
    const res = await request(app).post(`${AUTH}/signup`).send(validUser);

    expect(res.status).toBe(404);
  });
});
