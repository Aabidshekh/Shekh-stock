function acquireSingleInstanceLock({ app, getMainWindow }) {
  if (!app || typeof app.requestSingleInstanceLock !== "function" ||
      typeof app.quit !== "function" || typeof app.on !== "function") {
    throw new Error("Electron app single-instance APIs are required.");
  }
  if (typeof getMainWindow !== "function") {
    throw new Error("A main-window getter is required.");
  }

  const hasLock = app.requestSingleInstanceLock();
  if (!hasLock) {
    app.quit();
    return false;
  }

  app.on("second-instance", () => {
    const window = getMainWindow();
    if (!window || (typeof window.isDestroyed === "function" && window.isDestroyed())) return;
    if (typeof window.isMinimized === "function" && window.isMinimized()) window.restore?.();
    if (typeof window.isVisible === "function" && !window.isVisible()) window.show?.();
    window.focus?.();
  });

  return true;
}

module.exports = { acquireSingleInstanceLock };
