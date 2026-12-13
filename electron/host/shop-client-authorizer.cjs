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

    // Never trust a client-supplied shop/location filter. Bind every
    // location-scoped read to the shop assigned to the authenticated device.
    const safeInput = command === "auth:logout" ? token : { ...input };
    const scopedFilters = ["devices:available","inventory:batches","inventory:batch-by-barcode",
      "sales:history","operations:history","dashboard:summary"];
    if (command === "catalog-categories:list") {
      safeInput.locationId = deviceContext.locationId;
    }
    if (scopedFilters.includes(command)) {
      safeInput.filters = { ...(safeInput.filters && typeof safeInput.filters === "object" ? safeInput.filters : {}),
        locationId:deviceContext.locationId };
    }
    if (command === "locations:list") {
      return {
        input:safeInput,
        afterDispatch(result) {
          if (Array.isArray(result)) return result.filter(location=>location?.id===deviceContext.locationId);
          if (result && Array.isArray(result.locations)) {
            return { ...result, locations:result.locations.filter(location=>location?.id===deviceContext.locationId) };
          }
          throw new Error("Host returned an invalid shop-location list.");
        }
      };
    }
    return { input:safeInput };
  };
}

module.exports = { createShopClientAuthorizer };
