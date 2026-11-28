const mongoose = require("mongoose");
const About = require("../models/About");

const {
  saveAboutImage,
  deleteAboutImage
} = require("../utils/aboutImage");

const parseJSON = (value, fieldName) => {
  if (value === undefined) return undefined;

  try {
    return typeof value === "string"
      ? JSON.parse(value)
      : value;
  } catch (error) {
    const err = new Error(
      `${fieldName} must contain valid JSON.`
    );
    err.statusCode = 400;
    throw err;
  }
};

const buildAboutPayload = (body) => {
  const payload = {};

  const stringFields = [
    "hotelName",
    "tagline",
    "description",
    "ourStory",
    "mission",
    "vision"
  ];

  stringFields.forEach((field) => {
    if (body[field] !== undefined) {
      if (typeof body[field] !== "string") {
        const err = new Error(
          `${field} must be a string.`
        );
        err.statusCode = 400;
        throw err;
      }

      payload[field] = body[field].trim();
    }
  });

  const jsonFields = [
    "coreValues",
    "gallery",
    "achievements",
    "statistics",
    "contact"
  ];

  jsonFields.forEach((field) => {
    if (body[field] !== undefined) {
      payload[field] = parseJSON(
        body[field],
        field
      );
    }
  });

  if (body.isActive !== undefined) {
    if (
      body.isActive !== "true" &&
      body.isActive !== "false" &&
      body.isActive !== true &&
      body.isActive !== false
    ) {
      const err = new Error(
        "isActive must be true or false."
      );
      err.statusCode = 400;
      throw err;
    }

    payload.isActive =
      body.isActive === true ||
      body.isActive === "true";
  }

  return payload;
};

const handleError = (res, error) => {
  console.error("ABOUT API ERROR:", error);

  if (
    error.name === "ValidationError" ||
    error.name === "CastError" ||
    error.statusCode === 400
  ) {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "About record already exists. Please try again."
    });
  }

  return res.status(500).json({
    success: false,
    message: "Internal server error."
  });
};

const getAbout = async (req, res) => {
  try {
    const about = await About.findOne({
      singletonKey: "main"
    }).select("-singletonKey -__v");

    if (!about) {
      return res.status(404).json({
        success: false,
        message: "About information not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "About information fetched successfully.",
      about
    });

  } catch (error) {
    return handleError(res, error);
  }
};

const createOrUpdateAbout = async (req, res) => {
  let newImage = null;

  try {
    const payload = buildAboutPayload(req.body);

    if (req.file) {
      newImage = await saveAboutImage(req.file);
      payload.mainImage = newImage;
    }

    let about;

    try {
      about = await About.findOneAndUpdate(
        { singletonKey: "main" },
        { $set: payload },
        {
          new: true,
          upsert: true,
          runValidators: true,
          setDefaultsOnInsert: true
        }
      );
    } catch (error) {
      if (error.code !== 11000) {
        throw error;
      }

      about = await About.findOneAndUpdate(
        { singletonKey: "main" },
        { $set: payload },
        {
          new: true,
          runValidators: true
        }
      );

      if (!about) throw error;
    }

    if (
      newImage &&
      about.mainImage !== newImage
    ) {
      await deleteAboutImage(newImage);
      newImage = null;
    }

    return res.status(200).json({
      success: true,
      message: "About information saved successfully.",
      about
    });

  } catch (error) {
    if (newImage) {
      try {
        await deleteAboutImage(newImage);
      } catch (cleanupError) {
        console.error("Image cleanup failed:", cleanupError);
      }
    }

    return handleError(res, error);
  }
};

const updateAbout = async (req, res) => {
  let newImage = null;

  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid About ID."
      });
    }

    const existingAbout = await About.findOne({
      _id: id,
      singletonKey: "main"
    });

    if (!existingAbout) {
      return res.status(404).json({
        success: false,
        message: "About information not found."
      });
    }

    const payload = buildAboutPayload(req.body);

    if (req.file) {
      newImage = await saveAboutImage(req.file);
      payload.mainImage = newImage;
    }

    const oldImage = existingAbout.mainImage;

    const about = await About.findOneAndUpdate(
      {
        _id: id,
        singletonKey: "main"
      },
      { $set: payload },
      {
        new: true,
        runValidators: true
      }
    );

    if (!about) {
      return res.status(404).json({
        success: false,
        message: "About information not found."
      });
    }

    if (
      newImage &&
      oldImage &&
      oldImage !== about.mainImage
    ) {
      await deleteAboutImage(oldImage);
    }

    return res.status(200).json({
      success: true,
      message: "About information updated successfully.",
      about
    });

  } catch (error) {
    if (newImage) {
      try {
        await deleteAboutImage(newImage);
      } catch (cleanupError) {
        console.error("Image cleanup failed:", cleanupError);
      }
    }

    return handleError(res, error);
  }
};

const deleteAbout = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid About ID."
      });
    }

    const about = await About.findOneAndDelete({
      _id: id,
      singletonKey: "main"
    });

    if (!about) {
      return res.status(404).json({
        success: false,
        message: "About information not found."
      });
    }

    if (about.mainImage) {
      try {
        await deleteAboutImage(about.mainImage);
      } catch (imageError) {
        console.error(
          "About image deletion failed:",
          imageError
        );
      }
    }

    return res.status(200).json({
      success: true,
      message: "About information deleted successfully."
    });

  } catch (error) {
    return handleError(res, error);
  }
};

module.exports = {
  getAbout,
  createOrUpdateAbout,
  updateAbout,
  deleteAbout
};