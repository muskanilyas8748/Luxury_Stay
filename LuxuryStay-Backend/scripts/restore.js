/*
| Restore a backup made by scripts/backup.js
| Usage: npm run restore -- backups/2026-11-22T02-00-00-000Z
| WARNING: replaces the contents of every collection found in the folder.
*/
const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const { EJSON } = mongoose.mongo.BSON;

dotenv.config();

const run = async () => {
  const folder = process.argv[2];
  if (!folder || !fs.existsSync(folder)) {
    throw new Error("Pass the backup folder, e.g. npm run restore -- backups/<folder>");
  }

  await mongoose.connect(process.env.MONGO_URI);

  for (const file of fs.readdirSync(folder).filter((f) => f.endsWith(".json"))) {
    const name = path.basename(file, ".json");
    const docs = EJSON.parse(fs.readFileSync(path.join(folder, file), "utf8"));
    const collection = mongoose.connection.db.collection(name);
    await collection.deleteMany({});
    if (docs.length) await collection.insertMany(docs);
    console.log(`  ${name}: restored ${docs.length} documents`);
  }

  console.log("Restore complete.");
};

run()
  .catch((error) => {
    console.error("Restore failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
