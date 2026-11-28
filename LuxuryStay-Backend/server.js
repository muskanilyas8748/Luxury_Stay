const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();

const validateEnvironment = () => {
  const problems = [];
  const secret = process.env.JWT_SECRET || "";

  if (secret.length < 16) {
    problems.push("JWT_SECRET is missing or shorter than 16 characters.");
  } else if (/replace_with|your[-_ ]?(own[-_ ]?)?secret|changeme/i.test(secret)) {
    problems.push("JWT_SECRET still contains the example text. Set a long random value in .env.");
  }

  if (!process.env.MONGO_URI) {
    console.warn("MONGO_URI is not set. Using mongodb://127.0.0.1:27017/luxurystay_hms");
  }

  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn("SMTP_USER / SMTP_PASS are not set. E-mails (verification, invoices) will not be sent.");
  }

  if (problems.length) {
    problems.forEach((problem) => console.error(`Configuration error: ${problem}`));
    process.exit(1);
  }
};

validateEnvironment();

const app = require("./app");
const connectDB = require("./config/db");

const PORT = Number(process.env.PORT) || 5000;

let server = null;
let isShuttingDown = false;

const shutdown = async (signal) => {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  console.log(`\n${signal} received.`);
  console.log("Closing LuxuryStay Backend...");

  try {
    if (server && server.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            return reject(error);
          }

          resolve();
        });
      });

      console.log("HTTP server closed successfully.");
    }

    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();

      console.log("MongoDB connection closed successfully.");
    }

    console.log("LuxuryStay server stopped successfully.");

    process.exitCode = 0;

  } catch (error) {
    console.error(
      "Shutdown Error:",
      error.message
    );

    process.exitCode = 1;
  }
};

const startServer = async () => {
  try {

    await connectDB();

    console.log("MongoDB connected successfully.");

    server = app.listen(PORT, () => {
      console.log("====================================");
      console.log("   LuxuryStay Hospitality Backend");
      console.log("====================================");

      console.log(
        `Server URL: http://localhost:${PORT}`
      );

      console.log(
        `API URL: http://localhost:${PORT}/api/v1`
      );

      console.log(
        `Uploads URL: http://localhost:${PORT}/uploads`
      );

      console.log(
        `Environment: ${process.env.NODE_ENV || "development"}`
      );

      console.log(
        `Database: ${mongoose.connection.name}`
      );

      console.log(
        "Status: Server Running Successfully"
      );

      console.log("====================================");
    });

    server.on("error", (error) => {
      console.error(
        "Server Error:",
        error.message
      );

      if (error.code === "EADDRINUSE") {
        console.error(
          `Port ${PORT} is already in use.`
        );
      }

      if (error.code === "EACCES") {
        console.error(
          `Permission denied for port ${PORT}.`
        );
      }

      shutdown("SERVER_ERROR");
    });

  } catch (error) {
    console.error(
      "Unable to start LuxuryStay Backend:",
      error.message
    );

    if (mongoose.connection.readyState !== 0) {
      try {
        await mongoose.connection.close();

        console.log(
          "Database connection closed after startup failure."
        );

      } catch (dbError) {
        console.error(
          "Database cleanup failed:",
          dbError.message
        );
      }
    }

    process.exitCode = 1;
  }
};

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason instanceof Error ? reason.message : reason);
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught exception:", error.message);
  shutdown("UNCAUGHT_EXCEPTION");
});

process.once("SIGINT", () => {
  shutdown("SIGINT");
});

process.once("SIGTERM", () => {
  shutdown("SIGTERM");
});

startServer();