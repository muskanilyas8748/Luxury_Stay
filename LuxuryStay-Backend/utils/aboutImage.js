const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const uploadDirectory = path.join(
  process.cwd(),
  "uploads",
  "about"
);

const saveAboutImage = async (file) => {
  if (!file) return null;

  await fs.promises.mkdir(uploadDirectory, {
    recursive: true
  });

  const extensionMap = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp"
  };

  const extension = extensionMap[file.mimetype];

  if (!extension) {
    throw new Error("Invalid image format.");
  }

  const fileName =
    `about-${Date.now()}-${crypto.randomUUID()}${extension}`;

  const filePath = path.join(
    uploadDirectory,
    fileName
  );

  await fs.promises.writeFile(filePath, file.buffer);

  return `/uploads/about/${fileName}`;
};

const deleteAboutImage = async (imageUrl) => {
  if (!imageUrl) return;

  const prefix = "/uploads/about/";

  if (!imageUrl.startsWith(prefix)) return;

  const fileName = imageUrl.slice(prefix.length);

  if (
    !fileName ||
    path.basename(fileName) !== fileName
  ) {
    return;
  }

  const filePath = path.join(
    uploadDirectory,
    fileName
  );

  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
};

module.exports = {
  saveAboutImage,
  deleteAboutImage
};