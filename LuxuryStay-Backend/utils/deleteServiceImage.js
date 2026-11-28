
const fs = require("fs/promises");
const path = require("path");

const deleteServiceImage = async (imageUrl) => {
  if (!imageUrl) return;

  const filename = path.basename(imageUrl);

  const imagePath = path.join(
    __dirname,
    "../uploads/services",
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

module.exports = deleteServiceImage;
