const dotenv = require("dotenv");
dotenv.config();

const request = require("supertest");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const app = require("../app");

const User = require("../models/User");
const Room = require("../models/Room");
const RoomType = require("../models/RoomType");

const TEST_DB =
  process.env.TEST_MONGO_URI ||
  "mongodb://127.0.0.1:27017/luxurystay_test";

describe("LuxuryStay Room API", () => {
  let adminToken;
  let roomType;

  beforeAll(async () => {
    await mongoose.connect(TEST_DB);
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Room.deleteMany({}),
      RoomType.deleteMany({})
    ]);

    const hashedPassword = await bcrypt.hash("Test123456", 12);

    await User.create({
      name: "Test Admin",
      email: "admin@test.com",
      password: hashedPassword,
      role: "admin",
      isActive: true
    });

    roomType = await RoomType.create({
      name: "Test Deluxe Room",
      description: "Room for automated testing.",
      basePrice: 15000,
      capacity: 2,
      bedType: "king",
      amenities: ["WiFi", "Air Conditioning"]
    });

    const loginResponse = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: "admin@test.com",
        password: "Test123456"
      });

    adminToken =
      loginResponse.body.token ||
      loginResponse.body.data?.token;

    if (!adminToken) {
      throw new Error("Unable to generate admin test token.");
    }
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  test("POST /api/v1/rooms - should create a room", async () => {
    const response = await request(app)
      .post("/api/v1/rooms")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        roomNumber: "901",
        roomType: roomType._id.toString(),
        floor: 9,
        capacity: 2,
        pricePerNight: 15000,
        status: "available",
        description: "Test luxury room",
        amenities: ["WiFi", "Air Conditioning"]
      });

    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);

    const room = await Room.findOne({
      roomNumber: "901"
    });

    expect(room).not.toBeNull();
  });

  test("GET /api/v1/rooms - should return rooms", async () => {
    await Room.create({
      roomNumber: "902",
      roomType: roomType._id,
      floor: 9,
      capacity: 2,
      pricePerNight: 15000,
      status: "available"
    });

    const response = await request(app)
      .get("/api/v1/rooms")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
  });

  test("GET /api/v1/rooms/:id - should return room details", async () => {
    const room = await Room.create({
      roomNumber: "903",
      roomType: roomType._id,
      floor: 9,
      capacity: 2,
      pricePerNight: 15000,
      status: "available"
    });

    const response = await request(app)
      .get(`/api/v1/rooms/${room._id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
  });

  test("GET /api/v1/rooms - should reject missing token", async () => {
    const response = await request(app)
      .get("/api/v1/rooms");

    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);
  });
});