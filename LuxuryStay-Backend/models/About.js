const mongoose = require("mongoose");

const aboutSchema = new mongoose.Schema(
  {
    singletonKey: {
      type: String,
      default: "main",
      required: true,
      unique: true,
      immutable: true
    },

    hotelName: {
      type: String,
      required: [true, "Hotel name is required."],
      trim: true,
      maxlength: 100
    },

    tagline: {
      type: String,
      trim: true,
      maxlength: 200,
      default: ""
    },

    description: {
      type: String,
      required: [true, "About description is required."],
      trim: true
    },

    ourStory: {
      type: String,
      trim: true,
      default: ""
    },

    mission: {
      type: String,
      trim: true,
      default: ""
    },

    vision: {
      type: String,
      trim: true,
      default: ""
    },

    coreValues: [
      {
        title: {
          type: String,
          required: true,
          trim: true
        },
        description: {
          type: String,
          required: true,
          trim: true
        }
      }
    ],

    mainImage: {
      type: String,
      default: ""
    },

    gallery: {
      type: [String],
      default: []
    },

    achievements: [
      {
        title: {
          type: String,
          required: true,
          trim: true
        },
        description: {
          type: String,
          trim: true,
          default: ""
        },
        year: {
          type: Number,
          min: 1900
        }
      }
    ],

    statistics: {
      rooms: {
        type: Number,
        min: 0,
        default: 0
      },
      suites: {
        type: Number,
        min: 0,
        default: 0
      },
      yearsOfExperience: {
        type: Number,
        min: 0,
        default: 0
      },
      happyGuests: {
        type: Number,
        min: 0,
        default: 0
      }
    },

    contact: {
      email: {
        type: String,
        trim: true,
        lowercase: true,
        default: ""
      },
      phone: {
        type: String,
        trim: true,
        default: ""
      },
      address: {
        type: String,
        trim: true,
        default: ""
      }
    },

    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

aboutSchema.index(
  { singletonKey: 1 },
  { unique: true }
);

module.exports = mongoose.model("About", aboutSchema);