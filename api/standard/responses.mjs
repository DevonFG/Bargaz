export function successResponse(service, requestId, data) {return {success: true, service, requestId, data};}
export function errorResponse(service, requestId, code, message, details) {return {
    success: false, service, requestId,
    error: {code, message, ...(details === undefined ? {} : { details })}
};}
export class ApiError extends Error {constructor(status, code, message) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.code = code;
}}