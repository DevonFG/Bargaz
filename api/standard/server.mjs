import Fastify from "fastify";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import {defineRoute, API_NETWORK, API_PRINCIPAL, API_RESPONSE} from "./contract.mjs";
import {ApiError, successResponse, errorResponse} from "./responses.mjs";
export function createApiServer({service, network, routes = [], authenticate, tls}) {
    if (typeof service !== "string" || !service.trim()) {throw new Error("An API service name is required.");}
    if (!Object.values(API_NETWORK).includes(network)) {throw new Error("An API network type is required.");}
    const server = Fastify({
        logger: false,
        trustProxy: false,
        requestIdHeader: false,
        genReqId: () => randomUUID(),
        bodyLimit: 1024 * 1024,
        requestTimeout: 30000,
        exposeHeadRoutes: false,
        ...(tls ? { https: tls } : {})
    });
    server.decorateRequest("principal", null);
    server.addHook("onRequest", async (request, reply) => {reply.header("X-Request-ID", request.id); reply.header("Cache-Control", "no-store"); reply.header("X-Content-Type-Options", "nosniff");});
    server.setNotFoundHandler((request, reply) => {
        return reply.code(404).send(errorResponse(service, request.id, "ROUTE_NOT_FOUND", "The requested API route does not exist."));
    });
    server.setErrorHandler((error, request, reply) => {
        let status = 500;
        let code = "INTERNAL_ERROR";
        let message = "An internal API error occurred.";
        if (error instanceof ApiError) {status = error.status; code = error.code; message = error.message;
        } else if (error.validation) {status = 400; code = "INVALID_REQUEST"; message = "The request contains invalid information.";
        } else if (error.statusCode === 413) {status = 413; code = "REQUEST_TOO_LARGE"; message = "The request exceeds the permitted size.";
        } else if (error.statusCode === 415) {status = 415; code = "UNSUPPORTED_CONTENT_TYPE"; message = "The request content type is not supported.";
        } else if (error.statusCode === 400) {status = 400; code = "INVALID_REQUEST"; message = "The request could not be processed.";}
        if (status === 401) {reply.header("WWW-Authenticate", 'Bearer realm="Bargaz API"');}
        return reply.code(status).send(errorResponse(service, request.id, code, message));
    });
    for (const definition of routes) {
        const route = defineRoute(definition);
        if (network === API_NETWORK.PUBLIC && route.network === API_NETWORK.PRIVATE) {continue;}
        const schema = { ...route.schema };
        if (route.responseType === API_RESPONSE.JSON) {
            if (!route.responseSchema || typeof route.responseSchema !== "object") {throw new Error(`Missing response schema for ${route.path}`);}
            schema.response = {200: {
                type: "object",
                additionalProperties: false,
                required: ["success", "service", "requestId", "data"],
                properties: {success: { type: "boolean" }, service: { type: "string" }, requestId: { type: "string" }, data: route.responseSchema}}
            };
        }

        server.route({
            method: route.method, url: route.path, schema,
            onRequest: async (request, reply) => {
                if (typeof authenticate !== "function") {throw new ApiError(503, "AUTH_UNAVAILABLE", "API authentication is unavailable.");}
                const principal = await authenticate({request,route, network});
                if (!principal) {throw new ApiError(401, "AUTHENTICATION_REQUIRED", "Valid API credentials are required.");}
                if (network === API_NETWORK.PUBLIC && principal.type === API_PRINCIPAL.SERVICE
                ) {throw new ApiError(403, "NETWORK_ACCESS_DENIED", "Internal credentials require the private network.");}
                if (!route.principals.includes(principal.type)) {throw new ApiError(403, "PRINCIPAL_NOT_ALLOWED", "This credential type cannot access this operation.");}
                if (!Array.isArray(principal.permissions) || !route.permissions.every(permission => principal.permissions.includes(permission))
                ) {throw new ApiError(403, "PERMISSION_DENIED", "Insufficient API permissions.");}
                if (route.schema?.body) {
                    const contentType = request.headers["content-type"] ?.split(";")[0].trim().toLowerCase();
                    if (contentType !== "application/json") {throw new ApiError(415, "UNSUPPORTED_CONTENT_TYPE", "This operation requires JSON.");}
                } request.principal = principal;
            },
            handler: async (request, reply) => {
                const result = await route.handler({request, principal: request.principal, params: request.params, query: request.query, body: request.body});
                if (route.responseType === API_RESPONSE.JSON) {return successResponse(service, request.id, result);}
                if (!Buffer.isBuffer(result) && !(result instanceof Readable)
                ) {throw new ApiError(500, "INVALID_RESPONSE", "The API returned an invalid binary response.");}
                return reply.type(route.contentType || "application/octet-stream").send(result);
            }
        });
    } return server;
}
