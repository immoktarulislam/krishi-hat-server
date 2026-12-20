import * as service from './ai.service.js';
import { asyncHandler } from '../../lib/http.js';

export const chat = asyncHandler(async (req, res) => {
  const answer = await service.assistant(req.body.question);
  res.json({ answer });
});

export const describe = asyncHandler(async (req, res) => {
  const description = await service.describeBatch(req.body);
  res.json({ description });
});

export const price = asyncHandler(async (req, res) => {
  res.json(await service.priceSuggestion(req.body));
});
