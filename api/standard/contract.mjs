export const API_STANDARD_VERSION = 1;
export const API_ACCESS = Object.freeze({PUBLIC: "public", PRIVATE: "private"});
export const API_NETWORK = Object.freeze({PUBLIC: "public", PRIVATE: "private"});
export const API_PRINCIPAL = Object.freeze({ACCOUNT: "account", DEVELOPER: "developer", SERVICE: "service"});
export const API_RESPONSE = Object.freeze({JSON: "json", BINARY: "binary", STREAM: "stream"});
export function defineRoute(definition) {
    const methods = ["GET", "POST", "PUT", "PATCH", "DELETE"];
    if (!methods.includes(definition.method)) {throw new Error("Invalid API method.");}
    if (!/^\/api\/v[1-9]\d*\//.test(definition.path)) {throw new Error("API routes must have a versioned path.");}
    if (!Object.values(API_ACCESS).includes(definition.access)) {throw new Error("API access level must be specified.");}
    if (!Object.values(API_NETWORK).includes(definition.network)) {throw new Error("API netowrk type much be specified.");}
    if (
        !Array.isArray(definition.principals) ||
        definition.principals.length === 0 ||
        !definition.principals.every(principal => Object.values(API_PRINCIPAL).includes(principal))
    ) {throw new Error("Valid API principal types must be specified.");}
    if (
        !Array.isArray(definition.permissions) ||
        definition.permissions.length === 0 ||
        !definition.permissions.every(permission => typeof permission === "string" && permission.trim().length > 0)
    ) {throw new Error("API permissions must be specified.");}
    if (!Object.values(API_RESPONSE).includes(definition.responseType)) {throw new Error("API response type must be specified.");}
    if (
        typeof definition.description !== "string" ||
        !definition.description.trim()
    ) {throw new Error("API route description must be specified.");}
    if (typeof definition.handler !== "function") {throw new Error("API route must have a handler.");}
    return Object.freeze({...definition, permissions: Object.freeze([...definition.permissions]), principals: Object.freeze([...definition.principals])});
}