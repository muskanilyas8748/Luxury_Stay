const dotenv = require("dotenv");
dotenv.config();

const request = require("supertest");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const app = require("../app");
const User = require("../models/User");

const TEST_DB =
  process.env.TEST_MONGO_URI ||
  "mongodb://127.0.0.1:27017/luxurystay_test";

describe("LuxuryStay Authentication API", () => {
  let authToken;

  beforeAll(async () => {
    await mongoose.connect(TEST_DB);
  });

  beforeEach(async () => {
    await User.deleteMany({});
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  test("POST /api/v1/auth/register - should register a guest", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Test Guest",
        email: "testguest@example.com",
        password: "Test123456",
        phone: "03001234567"
      });

    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);

    const user = await User.findOne({
      email: "testguest@example.com"
    });

    expect(user).not.toBeNull();
    expect(user.role).toBe("guest");
  });

  test("POST /api/v1/auth/login - should login successfully", async () => {
    const hashedPassword = await bcrypt.hash("Test123456", 12);

    await User.create({
      name: "Test Admin",
      email: "admin@test.com",
      password: hashedPassword,
      role: "admin"
    });

    const response = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: "admin@test.com",
        password: "Test123456"
      });

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);

    authToken =
      response.body.token ||
      response.body.data?.token;

    expect(authToken).toBeTruthy();
  });

  test("GET /api/v1/auth/me - should return logged-in user", async () => {
    const hashedPassword = await bcrypt.hash("Test123456", 12);

    await User.create({
      name: "Test Admin",
      email: "admin@test.com",
      password: hashedPassword,
      role: "admin"
    });

    const loginResponse = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: "admin@test.com",
        password: "Test123456"
      });

    const token =
      loginResponse.body.token ||
      loginResponse.body.data?.token;

    expect(token).toBeTruthy();

    const response = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
  });

  test("GET /api/v1/auth/me - should reject missing token", async () => {
    const response = await request(app)
      .get("/api/v1/auth/me");

    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);
  });
});