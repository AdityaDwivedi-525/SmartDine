import { ZodError } from 'zod'
import { env } from '../config/env.js'

export function notFoundHandler(req, _res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`)
  error.statusCode = 404
  next(error)
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Validation error',
      errors: err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    })
  }

  if (err instanceof SyntaxError && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON payload',
    })
  }

  if (err?.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'A record with the provided unique value already exists',
    })
  }

  if (err?.name === 'ValidationError' && err?.errors) {
    return res.status(400).json({
      success: false,
      message: 'Validation error',
      errors: Object.entries(err.errors).map(([path, detail]) => ({
        path,
        message: detail?.message || 'Invalid value',
      })),
    })
  }

  const statusCode = Number.isInteger(err.statusCode)
    ? err.statusCode
    : Number.isInteger(err.status)
      ? err.status
      : 500

  const isServerError = statusCode >= 500
  const message =
    isServerError && env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error'

  const response = {
    success: false,
    message,
  }

  if (env.NODE_ENV === 'development' && err.stack) {
    response.stack = err.stack
  }

  return res.status(statusCode).json(response)
}
