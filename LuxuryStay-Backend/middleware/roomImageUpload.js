const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const uploadDirectory = path.join(
  __dirname,
  "..",
  "uploads",
  "rooms"
);

fs.mkdirSync(uploadDirectory, {
  recursive: true
});

const allowedMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp"
];

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDirectory);
  },

  filename: (req, file, cb) => {
    const extensionMap = {
      "image/jpeg": ".jpg",
      "image/png": ".png",
      "image/webp": ".webp"
    };

    const extension = extensionMap[file.mimetype];

    const filename = `room-${Date.now()}-${crypto.randomUUID()}${extension}`;

    cb(null, filename);
  }
});

const fileFilter = (req, file, cb) => {
  if (!allowedMimeTypes.includes(file.mimetype)) {
    const error = new Error(
      "Only JPEG, PNG and WEBP images are allowed."
    );

    error.statusCode = 400;

    return cb(error);
  }

  cb(null, true);
};

const uploadRoomImage = multer({
  storage,
  fileFilter,

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1
  }
});

module.exports = uploadRoomImage;