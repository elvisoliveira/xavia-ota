// Hand-rolled req/res mocks — replaces node-mocks-http (10 transitive deps
// for the handful of fields our handlers actually touch). Kept API-compatible
// with the createMocks surface the tests already used.
import type { NextApiRequest, NextApiResponse } from 'next';

interface MockOptions {
  method?: string;
  headers?: Record<string, string>;
  query?: Record<string, string>;
  // Object bodies show up as req.body (Next's JSON bodyParser); a Buffer is
  // streamed through the request's async iterator (bodyParser off, upload.ts).
  body?: unknown;
}

export interface MockResponse extends NextApiResponse {
  _getStatusCode(): number;
  _getData(): string;
  _getHeaders(): Record<string, unknown>;
}

export function createMocks(options: MockOptions = {}) {
  const rawBody = Buffer.isBuffer(options.body) ? options.body : null;

  const req = {
    method: options.method ?? 'GET',
    headers: options.headers ?? {},
    query: options.query ?? {},
    body: rawBody ? undefined : options.body,
    async *[Symbol.asyncIterator]() {
      if (rawBody) yield rawBody;
    },
  } as unknown as NextApiRequest;

  let statusCode = 200;
  let data = '';
  const headers: Record<string, unknown> = {};

  const res = {
    get statusCode() {
      return statusCode;
    },
    set statusCode(code: number) {
      statusCode = code;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      data = JSON.stringify(payload);
      return res;
    },
    setHeader(name: string, value: unknown) {
      headers[name.toLowerCase()] = value;
      return res;
    },
    write(chunk: string | Buffer) {
      data += chunk.toString();
      return true;
    },
    end(chunk?: string | Buffer) {
      if (chunk) data += chunk.toString();
      return res;
    },
    _getStatusCode: () => statusCode,
    _getData: () => data,
    _getHeaders: () => headers,
  } as unknown as MockResponse;

  return { req, res };
}
