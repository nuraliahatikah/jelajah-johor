/** Vercel serverless entry. */
import { handleApi } from '../dist-api/api.js';

export default async function handler(req, res) {
  const token = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '') || null;
  const response = await handleApi({
    method: req.method ?? 'GET',
    path: (req.url ?? '/api/').split('?')[0],
    body: req.body ?? {},
    token,
  });
  if (!response) {
    res.status(404).json({ error: 'API route not found.' });
    return;
  }
  res.status(response.status).json(response.json);
}
