
const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");

const uploadDirectory = path.join(
  __dirname,
  "..",
  "uploads",
  "room-types"
);

const saveRoomTypeImage = async (file) => {
  if (!file || !file.buffer) {
    throw new Error("Image file is required.");
  }

  const allowedMimeTypes = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp"
  };

  const extension = allowedMimeTypes[file.mimetype];

  if (!extension) {
    throw new Error("Only JPG, PNG and WEBP images are allowed.");
  }

  await fs.mkdir(uploadDirectory, {
    recursive: true
  });

  const filename = `room-type-${crypto.randomUUID()}${extension}`;

  const imagePath = path.join(
    uploadDirectory,
    filename
  );

  await fs.writeFile(imagePath, file.buffer, {
    flag: "wx"
  });

  return `/uploads/room-types/${filename}`;
};

module.exports = saveRoomTypeImage;
