const mongoose = require("mongoose");

const Service = require("../models/Service");
const deleteServiceImage = require("../utils/deleteServiceImage");

const isAuthenticatedStaff = (user) => {
  if (!user) return false;

  const allowedRoles = [
    "admin",
    "manager",
    "receptionist",
    "housekeeping"
  ];

  return allowedRoles.includes(user.role);
};

const PUBLIC_FIELDS =
  "serviceType name description price imageUrl";

const parsePrice = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : NaN;
};

const createService = async (req, res, next) => {
  try {
    const {
      serviceType,
      name,
      description,
      price
    } = req.body;

    const servicePrice = parsePrice(price);

    if (Number.isNaN(servicePrice)) {
      if (req.file) {
        await deleteServiceImage(
          `/uploads/services/${req.file.filename}`
        ).catch(() => {});
      }

      return res.status(400).json({
        success: false,
        message: "Price must be a valid non-negative amount."
      });
    }

    if (!serviceType || !name) {
      return res.status(400).json({
        success: false,
        message: "Service type and name are required."
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Service image is required."
      });
    }

    const existingService = await Service.findOne({
      serviceType
    });

    if (existingService) {
      return res.status(409).json({
        success: false,
        message: "This service type already exists."
      });
    }

    const imageUrl =
      `/uploads/services/${req.file.filename}`;

    const service = await Service.create({
      serviceType,
      name,
      description: description || "",
      price: servicePrice === null ? 0 : servicePrice,
      imageUrl
    });

    return res.status(201).json({
      success: true,
      message: "Service created successfully.",
      service
    });

  } catch (error) {
    if (req.file) {
      try {
        await deleteServiceImage(
          `/uploads/services/${req.file.filename}`
        );
      } catch (cleanupError) {
        console.error(
          "Image cleanup failed:",
          cleanupError.message
        );
      }
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This service type already exists."
      });
    }

    next(error);
  }
};

const getServices = async (req, res, next) => {
  try {
    const isStaff = isAuthenticatedStaff(req.user);

    const filter = {};

    if (!isStaff) {
      filter.isActive = true;
    }

    if (
      req.query.isActive !== undefined &&
      isStaff
    ) {
      if (!["true", "false"].includes(req.query.isActive)) {
        return res.status(400).json({
          success: false,
          message: "Invalid isActive filter."
        });
      }

      filter.isActive = req.query.isActive === "true";
    }

    const selectFields = isStaff
      ? ""
      : PUBLIC_FIELDS;

    const services = await Service.find(filter)
      .select(selectFields)
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Services fetched successfully.",
      totalServices: services.length,
      services
    });

  } catch (error) {
    next(error);
  }
};

const getServiceById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service ID."
      });
    }

    const isStaff = isAuthenticatedStaff(req.user);

    const service = await Service.findById(
      req.params.id
    );

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found."
      });
    }

    if (!isStaff && !service.isActive) {
      return res.status(404).json({
        success: false,
        message: "Service not found."
      });
    }

    if (!isStaff) {
      const safeService = {
        _id: service._id,
        serviceType: service.serviceType,
        name: service.name,
        description: service.description,
        price: service.price,
        imageUrl: service.imageUrl
      };

      return res.status(200).json({
        success: true,
        message: "Service details fetched successfully.",
        service: safeService
      });
    }

    return res.status(200).json({
      success: true,
      message: "Service details fetched successfully.",
      service
    });

  } catch (error) {
    next(error);
  }
};

const updateService = async (req, res, next) => {
  let newImageUrl = "";

  try {
    const { name, description, isActive, price } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service ID."
      });
    }

    const service = await Service.findById(
      req.params.id
    );

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found."
      });
    }

    if (name !== undefined) {
      if (!name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Service name cannot be empty."
        });
      }

      service.name = name.trim();
    }

    if (description !== undefined) {
      service.description = description.trim();
    }

    if (price !== undefined) {
      const servicePrice = parsePrice(price);

      if (servicePrice === null || Number.isNaN(servicePrice)) {
        return res.status(400).json({
          success: false,
          message: "Price must be a valid non-negative amount."
        });
      }

      service.price = servicePrice;
    }

    if (isActive !== undefined) {
      if (!["true", "false"].includes(isActive)) {
        return res.status(400).json({
          success: false,
          message: "Invalid service active status."
        });
      }

      service.isActive = isActive === "true";
    }

    const oldImageUrl = service.imageUrl;

    if (req.file) {
      newImageUrl =
        `/uploads/services/${req.file.filename}`;

      service.imageUrl = newImageUrl;
    }

    await service.save();

    if (newImageUrl && oldImageUrl) {
      try {
        await deleteServiceImage(oldImageUrl);
      } catch (deleteError) {
        console.error(
          "Old image deletion failed:",
          deleteError.message
        );
      }
    }

    return res.status(200).json({
      success: true,
      message: "Service updated successfully.",
      service
    });

  } catch (error) {
    if (newImageUrl) {
      try {
        await deleteServiceImage(newImageUrl);
      } catch (cleanupError) {
        console.error(
          "New image cleanup failed:",
          cleanupError.message
        );
      }
    }

    next(error);
  }
};

const deleteService = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service ID."
      });
    }

    const service = await Service.findById(
      req.params.id
    );

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found."
      });
    }

    await Service.findByIdAndDelete(service._id);

    if (service.imageUrl) {
      try {
        await deleteServiceImage(service.imageUrl);
      } catch (deleteError) {
        console.error(
          "Service image deletion failed:",
          deleteError.message
        );
      }
    }

    return res.status(200).json({
      success: true,
      message: "Service deleted successfully."
    });

  } catch (error) {
    next(error);
  }
};

module.exports = {
  createService,
  getServices,
  getServiceById,
  updateService,
  deleteService
};