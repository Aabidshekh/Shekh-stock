const REQUEST_ID = /^[a-f0-9-]{16,64}$/i;
const SHA256 = /^[a-f0-9]{64}$/i;
const DEFAULT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

function createLanRequestReplayGuard(db, { now = () => Date.now(), retentionMs = DEFAULT_RETENTION_MS } = {}) {
  if (!db || typeof db.prepare !== "function" || typeof db.transaction !== "function") {
    throw new TypeError("A host database connection is required.");
  }
  if (!Number.isSafeInteger(retentionMs) || retentionMs < 60_000 || retentionMs > 30 * 24 * 60 * 60 * 1000) {
    throw new TypeError("LAN replay retention must be between one minute and thirty days.");
  }
  const insert = db.prepare(
    "INSERT INTO lan_request_receipts(device_id,request_id,request_hash,created_at_ms) VALUES (?,?,?,?)"
  );
  const cleanup = db.prepare("DELETE FROM lan_request_receipts WHERE created_at_ms < ?");
  const consumeTransaction = db.transaction(({ deviceId, requestId, requestHash, timestamp }) => {
    cleanup.run(timestamp - retentionMs);
    insert.run(deviceId, requestId, requestHash, timestamp);
  });

  function consume({ deviceId, requestId, requestHash }) {
    if (typeof deviceId !== "string" || !deviceId.trim() ||
        typeof requestId !== "string" || !REQUEST_ID.test(requestId) ||
        typeof requestHash !== "string" || !SHA256.test(requestHash)) {
      throw new Error("Invalid LAN replay-protection record.");
    }
    try {
      consumeTransaction({ deviceId, requestId, requestHash, timestamp:now() });
      return { accepted:true };
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_PRIMARYKEY" ||
          error.code === "SQLITE_CONSTRAINT_UNIQUE") {
        const replayError = new Error("This LAN request was already received. Check its result before retrying.");
        replayError.code = "LAN_REQUEST_REPLAY";
        throw replayError;
      }
      throw error;
    }
  }

  return Object.freeze({ consume });
}

module.exports = { createLanRequestReplayGuard, DEFAULT_RETENTION_MS };
