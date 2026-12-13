function createShopClientAuthorizer({ auth }) {
  if (!auth || typeof auth.requireSession !== "function" ||
      typeof auth.logout !== "function") {
    throw new TypeError("The central authentication service is required.");
  }

  return async function authorizeCommand({ command, input, deviceContext }) {
    if (!deviceContext || typeof deviceContext.deviceId !== "string" ||
        typeof deviceContext.locationId !== "string") {
      throw new Error("Authenticated paired-device context is required.");
    }

    if (command === "auth:login") {
      return {
        input,
        afterDispatch(result) {
          const user = result?.user;
          const allowed = user && user.role === "staff" &&
            user.locationId === deviceContext.locationId &&
            typeof result.token === "string" && result.token.length >= 32;
          if (!allowed) {
            if (typeof result?.token === "string") auth.logout(result.token);
            throw new Error("This shop device accepts only staff assigned to its paired shop.");
          }
        }
      };
    }

    const token = command === "auth:logout" ? input?.token : input?.token;
    if (typeof token !== "string" || !token) {
      throw new Error("A valid staff session is required for this shop device.");
    }

    const user = auth.requireSession(token, {
      allowPasswordChange:command === "auth:change-password"
    });
    if (user.role !== "staff" || user.locationId !== deviceContext.locationId) {
      throw new Error("This staff account is not assigned to the paired shop.");
    }

    // The desktop IPC logout handler accepts a raw token. The LAN envelope
    // remains an object and never lets the caller choose a different location.
    return { input:command === "auth:logout" ? token : input };
  };
}

module.exports = { createShopClientAuthorizer };
