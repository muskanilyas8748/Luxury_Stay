/*
|--------------------------------------------------------------------------
| LuxuryStay database backup
|--------------------------------------------------------------------------
| Usage:   npm run backup
| Writes every collection to backups/<date-time>/<collection>.json and keeps
| only the newest BACKUP_KEEP folders (default 14).
| Schedule it daily (Windows Task Scheduler or cron) for automated backups:
|     0 2 * * *  cd /path/to/LuxuryStay-Backend && npm run backup
| No mongodump install is needed. Restore with: npm run restore -- <folder>
*/
const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const { EJSON } = mongoose.mongo.BSON;

dotenv.config();

const KEEP = Number(process.env.BACKUP_KEEP) || 14;
const ROOT = path.join(__dirname, "..", "backups");

const stamp = () => new Date().toISOString().replace(/[:.]/g, "-");

const prune = () => {
  if (!fs.existsSync(ROOT)) return;
  const folders = fs
    .readdirSync(ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  folders.slice(0, Math.max(0, folders.length - KEEP)).forEach((name) => {
    fs.rmSync(path.join(ROOT, name), { recursive: true, force: true });
  });
};

const run = async () => {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is missing in .env");

  await mongoose.connect(process.env.MONGO_URI);

  const target = path.join(ROOT, stamp());
  fs.mkdirSync(target, { recursive: true });

  const collections = await mongoose.connection.db.listCollections().toArray();
  let total = 0;

  for (const { name } of collections) {
    if (name.startsWith("system.")) continue;
    const docs = await mongoose.connection.db.collection(name).find({}).toArray();
    fs.writeFileSync(
      path.join(target, `${name}.json`),
      EJSON.stringify(docs, { relaxed: false }, 2)
    );
    total += docs.length;
    console.log(`  ${name}: ${docs.length} documents`);
  }

  prune();
  console.log(`Backup complete: ${total} documents saved to ${target}`);
};

run()
  .catch((error) => {
    console.error("Backup failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
