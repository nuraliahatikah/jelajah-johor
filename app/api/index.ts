/** Vercel serverless entry — routes /api/* to the shared router. */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleApi } from '../api.js';

export default function handler(req: VercelRequest, res: VercelResponse): void {
  const token = (req.headers.authorization as string | undefined)?.replace(/^Bearer\s+/i, '') ?? null;
  const response = handleApi({
    method: req.method ?? 'GET',
    path: req.url?.split('?')[0] ?? '/api/',
    body: req.body ?? {},
    token,
  });
  if (!response) {
    res.status(404).json({ error: 'API route not found.' });
    return;
  }
  res.status(response.status).json(response.json);
}
