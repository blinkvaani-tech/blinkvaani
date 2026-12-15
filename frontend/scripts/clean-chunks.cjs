const fs = require("node:fs");
const path = require("node:path");

const pubDir = path.resolve(__dirname, "..", "public");
const chunksDir = path.join(pubDir, "chunks");
fs.rmSync(chunksDir, { recursive: true, force: true });
