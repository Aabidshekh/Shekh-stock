
(function () {
  try {
    if (!window.shekhDesktop || !window.shekhDesktop.storage) return;
    const nativeStorage = window.localStorage;
    const bridge = window.shekhDesktop.storage;
    const storage = {
      getItem: key => bridge.getItem(String(key)),
      setItem: (key, value) => bridge.setItem(String(key), String(value)),
      removeItem: key => bridge.removeItem(String(key)),
      clear: () => bridge.clear(),
      key: index => bridge.key(index)
    };
    Object.defineProperty(storage, "length", { enumerable: true, get: () => bridge.getLength() });
    Object.defineProperty(window, "localStorage", { configurable: true, enumerable: true, value: storage });
  } catch (error) {
    console.error("Shekh Stock persistent storage bridge could not initialize.", error);
  }
})();
