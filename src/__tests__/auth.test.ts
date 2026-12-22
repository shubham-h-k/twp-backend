import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../app";
import { validUser } from "./fixtures";
import { AUTH } from "./constants";

describe("Auth routes", () => {
  // 1
  it("rejects signup with missing fields", async () => {
    const res = await request(app)
      .post(`${AUTH}/signup`)
      .send({ email: "test@test.com" }); // missing password, name, role

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Missing required field");
  });

  // 2
  it("rejects login with missing fields", async () => {
    const res = await request(app)
      .post(`${AUTH}/login`)
      .send({ email: "a@b.com" });
    expect(res.status).toBe(400);
  });

  // 3
  it("returns identical response for unknown email or wrong password", async () => {
    // unknown email and wrong password must be indistinguishable (same status, same body),
    // otherwise the API reveals which emails are registered (user enumeration)
    await request(app).post(`${AUTH}/signup`).send(validUser);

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

  // 4
  it("creates a user on valid signup", async () => {
    const res = await request(app).post(`${AUTH}/signup`).send(validUser);

    expect(res.status).toBe(201);
    expect(res.body.userId).toBeDefined();
  });

  // 5
  it("logs in with correct credentials and returns a token", async () => {
    // first create the user
    await request(app).post(`${AUTH}/signup`).send(validUser);

    // ...then log in as them
    const res = await request(app)
      .post(`${AUTH}/login`)
      .send({ email: "test@test.com", password: "test123" });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  // 6
  it("rejects duplicate email signup", async () => {
    // first create the user
    await request(app).post(`${AUTH}/signup`).send(validUser);

    const res = await request(app).post(`${AUTH}/signup`).send(validUser);

    expect(res.status).toBe(409);
  });

  // 7
  it("rejects /me with no token", async () => {
    const res = await request(app).get(`${AUTH}/me`);
    expect(res.status).toBe(401);
  });

  // 8
  it("rejects /me with an invalid token", async () => {
    const res = await request(app)
      .get(`${AUTH}/me`)
      .set("Authorization", "Bearer garbage");
    expect(res.status).toBe(401);
  });

  // 9
  it("returns user data on /me with a valid token", async () => {
    await request(app).post(`${AUTH}/signup`).send(validUser);
    const login = await request(app)
      .post(`${AUTH}/login`)
      .send({ email: validUser.email, password: validUser.password });
    const res = await request(app)
      .get(`${AUTH}/me`)
      .set("Authorization", `Bearer ${login.body.token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe("org_staff");
  });

  // 10
  it("rejects signup with email of different cases and spaces", async () => {
    const firstSignup = await request(app)
      .post(`${AUTH}/signup`)
      .send(validUser);
    const upperCaseSignup = await request(app)
      .post(`${AUTH}/signup`)
      .send({ ...validUser, email: validUser.email.toUpperCase() });
    const paddedSignup = await request(app)
      .post(`${AUTH}/signup`)
      .send({
        ...validUser,
        email: `   ${validUser.email}   `,
      });

    expect(firstSignup.status).toBe(201);
    expect(firstSignup.body.message).toBe("User created");

    expect(upperCaseSignup.status).toBe(409);
    expect(upperCaseSignup.body.message).toBe("Email already registered");

    expect(paddedSignup.status).toBe(409);
    expect(paddedSignup.body.message).toBe("Email already registered");
  });
});
