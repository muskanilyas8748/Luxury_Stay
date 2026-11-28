const dotenv = require("dotenv");
dotenv.config();

const request = require("supertest");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const app = require("../app");

const User = require("../models/User");
const Guest = require("../models/Guest");
const Room = require("../models/Room");
const RoomType = require("../models/RoomType");
const Reservation = require("../models/Reservation");

const TEST_DB =
  process.env.TEST_MONGO_URI ||
  "mongodb://127.0.0.1:27017/luxurystay_test";

describe("LuxuryStay Reservation API", () => {
  let adminToken;
  let guest;
  let room;

  beforeAll(async () => {
    await mongoose.connect(TEST_DB);
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Guest.deleteMany({}),
      Room.deleteMany({}),
      RoomType.deleteMany({}),
      Reservation.deleteMany({})
    ]);

    const hashedPassword = await bcrypt.hash("Test123456", 12);

    const admin = await User.create({
      name: "Test Admin",
      email: "admin@test.com",
      password: hashedPassword,
      role: "admin",
      isActive: true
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

    guest = await Guest.create({
      name: "Test Guest",
      email: "guest@test.com",
      phone: "03001234567",
      createdBy: admin._id
    });

    const roomType = await RoomType.create({
      name: "Test Deluxe Room",
      description: "Test room category",
      basePrice: 15000,
      capacity: 2,
      bedType: "king",
      amenities: ["WiFi"]
    });

    room = await Room.create({
      roomNumber: "901",
      roomType: roomType._id,
      floor: 9,
      capacity: 2,
      pricePerNight: 15000,
      status: "available"
    });
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  test("POST /api/v1/reservations - should create reservation", async () => {
    const response = await request(app)
      .post("/api/v1/reservations")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        guest: guest._id.toString(),
        room: room._id.toString(),
        checkInDate: "2027-01-10",
        checkOutDate: "2027-01-13",
        numberOfGuests: 2,
        specialRequests: "Non-smoking room",
        bookingSource: "admin"
      });

    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);

    const reservation = await Reservation.findOne({
      guest: guest._id,
      room: room._id
    });

    expect(reservation).not.toBeNull();
    expect(reservation.numberOfNights).toBe(3);
  });

  test("GET /api/v1/reservations - should return reservations", async () => {
    await Reservation.create({
      reservationNumber: "RES-TEST-001",
      guest: guest._id,
      room: room._id,
      checkInDate: new Date("2027-01-10"),
      checkOutDate: new Date("2027-01-13"),
      numberOfGuests: 2,
      numberOfNights: 3,
      pricePerNight: 15000,
      totalAmount: 45000,
      status: "confirmed"
    });

    const response = await request(app)
      .get("/api/v1/reservations")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
  });

  test("POST /api/v1/reservations - should reject overlapping booking", async () => {
    await Reservation.create({
      reservationNumber: "RES-TEST-002",
      guest: guest._id,
      room: room._id,
      checkInDate: new Date("2027-01-10"),
      checkOutDate: new Date("2027-01-13"),
      numberOfGuests: 2,
      numberOfNights: 3,
      pricePerNight: 15000,
      totalAmount: 45000,
      status: "confirmed"
    });

    const response = await request(app)
      .post("/api/v1/reservations")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        guest: guest._id.toString(),
        room: room._id.toString(),
        checkInDate: "2027-01-11",
        checkOutDate: "2027-01-14",
        numberOfGuests: 2,
        bookingSource: "admin"
      });

    expect(response.statusCode).toBe(409);
    expect(response.body.success).toBe(false);
  });

  test("GET /api/v1/reservations - should reject missing token", async () => {
    const response = await request(app)
      .get("/api/v1/reservations");

    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);
  });
});