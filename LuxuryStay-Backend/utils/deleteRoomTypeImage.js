const fs = require("fs/promises");
const path = require("path");

const uploadDirectory = path.join(
  __dirname,
  "..",
  "uploads",
  "room-types"
);

const deleteRoomTypeImage = async (imageUrl) => {
  if (!imageUrl || typeof imageUrl !== "string") {
    return;
  }

  const cleanUrl = imageUrl.split("?")[0];

  const filename = path.posix.basename(cleanUrl);

  if (
    !/^room-type-[a-f0-9-]+\.(jpg|png|webp)$/i.test(filename)
  ) {
    return;
  }

  if (
    !cleanUrl.startsWith("/uploads/room-types/")
  ) {
    return;
  }

  const imagePath = path.join(
    uploadDirectory,
    filename
  );

  try {
    await fs.unlink(imagePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
};

module.exports = deleteRoomTypeImage;