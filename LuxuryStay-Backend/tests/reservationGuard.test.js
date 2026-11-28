/*
 * Unit tests for the double-booking guard. The Reservation model is mocked,
 * so these run without a database.
 */
jest.mock("../models/Reservation", () => ({
  create: jest.fn(),
  findOne: jest.fn(),
  deleteOne: jest.fn()
}));

const Reservation = require("../models/Reservation");
const { createReservationSafely } = require("../utils/reservationGuard");

const baseData = {
  reservationNumber: "RES-1",
  room: "room1",
  checkInDate: new Date("2026-12-01"),
  checkOutDate: new Date("2026-12-03")
};

const withSelect = (value) => ({ select: jest.fn().mockResolvedValue(value) });

describe("createReservationSafely", () => {
  beforeEach(() => jest.resetAllMocks());

  it("keeps the booking when nothing else overlaps", async () => {
    Reservation.create.mockResolvedValue({ _id: "a", ...baseData });
    Reservation.findOne.mockReturnValue(withSelect(null));

    const result = await createReservationSafely(baseData);

    expect(result._id).toBe("a");
    expect(Reservation.deleteOne).not.toHaveBeenCalled();
  });

  it("rolls the booking back with a 409 when another one overlaps", async () => {
    Reservation.create.mockResolvedValue({ _id: "a", ...baseData });
    Reservation.findOne.mockReturnValue(withSelect({ _id: "b" }));

    await expect(createReservationSafely(baseData)).rejects.toMatchObject({
      statusCode: 409,
      name: "BookingConflictError"
    });
    expect(Reservation.deleteOne).toHaveBeenCalledWith({ _id: "a" });
  });

  it("retries with a new number when the reservation number collides", async () => {
    const clash = Object.assign(new Error("dup"), {
      code: 11000,
      keyValue: { reservationNumber: "RES-1" }
    });
    Reservation.create
      .mockRejectedValueOnce(clash)
      .mockResolvedValueOnce({ _id: "a", ...baseData });
    Reservation.findOne.mockReturnValue(withSelect(null));

    await createReservationSafely(baseData);

    expect(Reservation.create).toHaveBeenCalledTimes(2);
    expect(Reservation.create.mock.calls[1][0].reservationNumber).not.toBe("RES-1");
  });
});
