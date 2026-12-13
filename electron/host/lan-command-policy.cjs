const crypto = require("node:crypto");
const COMMAND_NAME = /^[a-z][a-z0-9:-]{1,79}$/;
const PROTOCOL_VERSION = 1;
const MAX_REQUEST_BYTES = 256 * 1024;

// Explicit shop-client LAN allowlist. Host setup, owner/staff administration,
// pairing administration, native file dialogs, imports, backups and migrations
// are deliberately excluded.
const LAN_CLIENT_COMMANDS = new Set([
  // Staff-only client surface. Owner-only stock intake, adjustments, catalog
  // administration, supplier/purchase data, and host administration stay local.
  "auth:login", "auth:logout", "auth:change-password",
  "locations:list", "products:list", "catalog-categories:list", "devices:available",
  "inventory:batches", "inventory:batch-by-barcode", "inventory:overview",
  "transfer:details", "transfer:create", "transfer:receive",
  "sale:create", "return:create", "damage:create",
  "sales:history", "sales:details", "dashboard:summary"
]);

function isLanClientCommandAllowed(command) {
  return typeof command === "string" && COMMAND_NAME.test(command) && LAN_CLIENT_COMMANDS.has(command);
}

function assertLanClientCommandAllowed(command) {
  if (!isLanClientCommandAllowed(command)) throw new Error("Command is not available to shop clients.");
  return command;
}

function validateLanRequestEnvelope(request) {
  if (!request || typeof request !== "object" || Array.isArray(request)) {
    throw new Error("Invalid LAN request envelope.");
  }
  const allowedFields = new Set(["version", "requestId", "command", "input"]);
  if (Object.keys(request).some(key => !allowedFields.has(key))) {
    throw new Error("LAN request contains unsupported fields.");
  }
  if (request.version !== PROTOCOL_VERSION) throw new Error("Unsupported LAN protocol version.");
  if (typeof request.requestId !== "string" || !/^[a-f0-9-]{16,64}$/i.test(request.requestId)) {
    throw new Error("Invalid LAN request identifier.");
  }
  assertLanClientCommandAllowed(request.command);
  if (request.input !== undefined &&
      (!request.input || typeof request.input !== "object" || Array.isArray(request.input))) {
    throw new Error("LAN command input must be an object.");
  }
  let bytes;
  try { bytes = Buffer.byteLength(JSON.stringify(request), "utf8"); }
  catch { throw new Error("LAN request is not serializable."); }
  if (bytes > MAX_REQUEST_BYTES) throw new Error("LAN request exceeds the size limit.");
  return request;
}

function createLanCommandAdapter({ dispatcher, authenticateDevice, authorizeCommand, replayGuard }) {
  if (!dispatcher || typeof dispatcher.dispatch !== "function" || typeof dispatcher.has !== "function") {
    throw new TypeError("A host command dispatcher is required.");
  }
  if (typeof authenticateDevice !== "function") {
    throw new TypeError("A paired-device authenticator is required.");
  }
  if (typeof authorizeCommand !== "function") {
    throw new TypeError("A shop-client command authorizer is required.");
  }
  if (!replayGuard || typeof replayGuard.consume !== "function") {
    throw new TypeError("A persistent LAN replay guard is required.");
  }
  return Object.freeze({
    async dispatch(request, deviceCredential) {
      const safeRequest = validateLanRequestEnvelope(request);
      if (typeof deviceCredential !== "string" || deviceCredential.length < 40 || deviceCredential.length > 128) {
        throw new Error("Authenticated paired-device context is required.");
      }
      // The host resolves identity and shop assignment from its pairing database;
      // no device ID or location ID is accepted from the client payload.
      const trustedContext = await authenticateDevice(deviceCredential);
      if (!trustedContext || typeof trustedContext !== "object" || Array.isArray(trustedContext) ||
          typeof trustedContext.deviceId !== "string" || !trustedContext.deviceId ||
          typeof trustedContext.locationId !== "string" || !trustedContext.locationId) {
        throw new Error("Authenticated paired-device context is required.");
      }
      if (!dispatcher.has(safeRequest.command)) throw new Error("Unknown host command.");
      // Authorization resolves the staff session against the paired device's
      // shop before a request ID is consumed. Invalid or expired staff sessions
      // therefore cannot burn a valid retry ID.
      const authorized = await authorizeCommand({
        command:safeRequest.command,
        input:safeRequest.input ?? {},
        deviceContext:trustedContext
      });
      if (!authorized || typeof authorized !== "object" ||
          !Object.prototype.hasOwnProperty.call(authorized, "input")) {
        throw new Error("Shop-client authorization did not return a valid command input.");
      }
      const requestHash = crypto.createHash("sha256")
        .update(JSON.stringify(safeRequest),"utf8").digest("hex");
      replayGuard.consume({
        deviceId:trustedContext.deviceId,
        requestId:safeRequest.requestId,
        requestHash
      });
      let result = await dispatcher.dispatch(
        safeRequest.command, trustedContext, authorized.input
      );
      if (typeof authorized.afterDispatch === "function") {
        const transformed = await authorized.afterDispatch(result);
        if (transformed !== undefined) result = transformed;
      }
      return result;
    }
  });
}

module.exports = {
  LAN_CLIENT_COMMANDS, PROTOCOL_VERSION, MAX_REQUEST_BYTES,
  isLanClientCommandAllowed, assertLanClientCommandAllowed,
  validateLanRequestEnvelope, createLanCommandAdapter
};
