const COMMAND_NAME = /^[a-z][a-z0-9:-]{1,79}$/;

function createCommandDispatcher() {
  const handlers = new Map();

  function register(command, handler) {
    if (typeof command !== "string" || !COMMAND_NAME.test(command)) {
      throw new Error("Invalid host command name.");
    }
    if (typeof handler !== "function") throw new Error("A host command handler is required.");
    if (handlers.has(command)) throw new Error("Host command is already registered: " + command);
    handlers.set(command, handler);
    return command;
  }

  async function dispatch(command, ...args) {
    const handler = handlers.get(command);
    if (!handler) throw new Error("Unknown host command.");
    return handler(...args);
  }

  function has(command) {
    return handlers.has(command);
  }

  function listCommands() {
    return [...handlers.keys()].sort();
  }

  return Object.freeze({ register, dispatch, has, listCommands });
}

function createElectronCommandAdapter({ ipcMain, isTrustedAppFrame, dispatcher }) {
  if (!ipcMain || typeof ipcMain.handle !== "function") throw new Error("Electron IPC main adapter is required.");
  if (typeof isTrustedAppFrame !== "function") throw new Error("A trusted-frame check is required.");
  if (!dispatcher || typeof dispatcher.register !== "function" || typeof dispatcher.dispatch !== "function") {
    throw new Error("A host command dispatcher is required.");
  }

  function handle(command, handler) {
    dispatcher.register(command, handler);
    ipcMain.handle(command, (event, ...args) => {
      if (!isTrustedAppFrame(event)) throw new Error("Untrusted application frame.");
      return dispatcher.dispatch(command, event, ...args);
    });
  }

  return Object.freeze({ handle });
}

module.exports = { createCommandDispatcher, createElectronCommandAdapter };
