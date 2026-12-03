"use strict";

const fs = require("node:fs");
const path = require("node:path");

const target = path.join(__dirname, "..", "node_modules", "node-gyp", "lib", "install.js");
if (!fs.existsSync(target)) process.exit(0);

let source = fs.readFileSync(target, "utf8");
if (source.includes("const [checksumBody, extractBody] = res.body.tee()")) process.exit(0);

const oldImport = "const { Transform, promises: { pipeline } } = require('stream')";
const newImport = "const { Transform, Readable, Writable, promises: { pipeline } } = require('stream')";
if (!source.includes(oldImport)) throw new Error("Unsupported node-gyp stream imports; refusing to patch.");

const oldBlock = [
  "await pipeline(",
  "              res.body,",
  "              // content checksum",
  "              new ShaSum((_, checksum) => {",
  "                const filename = path.basename(release.tarballUrl).trim()",
  "                contentShasums[filename] = checksum",
  "                log.verbose('content checksum', filename, checksum)",
  "              }),",
  "              tar.extract({",
  "                strip: 1,",
  "                cwd: tarExtractDir,",
  "                filter: isValid,",
  "                onwarn",
  "              })",
  "            )"
].join("\n");

const newBlock = [
  "const [checksumBody, extractBody] = res.body.tee()",
  "            await Promise.all([",
  "              pipeline(",
  "                Readable.fromWeb(checksumBody),",
  "                // content checksum",
  "                new ShaSum((_, checksum) => {",
  "                  const filename = path.basename(release.tarballUrl).trim()",
  "                  contentShasums[filename] = checksum",
  "                  log.verbose('content checksum', filename, checksum)",
  "                }),",
  "                new Writable({ write (_chunk, _encoding, callback) { callback() } })",
  "              ),",
  "              tar.extract({",
  "                input: extractBody,",
  "                strip: 1,",
  "                cwd: tarExtractDir,",
  "                filter: isValid,",
  "                onwarn",
  "              })",
  "            ])"
].join("\n");

if (!source.includes(oldBlock)) throw new Error("Unsupported node-gyp tar extraction block; refusing to patch.");
source = source.replace(oldImport, newImport).replace(oldBlock, newBlock);
fs.writeFileSync(target, source);
console.log("Patched node-gyp tarball extraction for tar 8 stream input.");
