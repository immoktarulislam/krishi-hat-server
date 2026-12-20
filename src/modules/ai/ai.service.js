import { Batch } from '../batch/batch.model.js';
import { HttpError } from '../../lib/http.js';

const callGemini = async (system, prompt) => {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new HttpError(503, 'AI assistant is not configured yet. Add GEMINI_API_KEY to the server .env file.');
  const model = (process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim();
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 700 },
      }),
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 429)
      throw new HttpError(429, 'AI free-tier limit reached. Please wait a moment and try again.');
    throw new HttpError(502, data?.error?.message || 'Gemini request failed. Please try again.');
  }
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('').trim();
  if (!text) throw new HttpError(502, 'AI returned an empty response. Please try again.');
  return text;
};

const openBatchSummary = async () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const batches = await Batch.find({ status: 'open', availableKg: { $gt: 0 }, harvestDate: { $gte: today } })
    .sort({ harvestDate: 1 })
    .limit(30)
    .lean();
  return batches.map(
    (b) =>
      `- ${b.title} | crop: ${b.cropName} (${b.category}) | district: ${b.district} | farm: ${b.farmName} | harvest: ${new Date(b.harvestDate).toDateString()} | price: BDT ${b.pricePerKg}/kg | available: ${b.availableKg} kg | min order: ${b.minOrderKg} kg | delivery: BDT ${b.deliveryCharge}`
  ).join('\n');
};

export const assistant = async (question) => {
  if (!question?.trim()) throw new HttpError(400, 'Please type a question');
  const data = await openBatchSummary();
  const system = `You are "Maushi", the friendly farm-produce assistant for KrishiHaat, a Bangladeshi farm-to-home harvest pre-order platform. Help buyers choose seasonal produce, understand ordering, delivery and payment on KrishiHaat. Only use the provided live batch data for availability, prices and dates; never invent batches. If asked something unrelated to KrishiHaat or farm produce, politely steer back. Answer concisely in the same language as the user (Bangla or English). Mention batch titles and prices when recommending.`;
  const prompt = `Live open harvest batches on KrishiHaat right now:\n${data || 'No open batches right now.'}\n\nBuyer's question: ${question}\n\nGive a helpful, concise answer with specific recommendations from the list above.`;
  return callGemini(system, prompt);
};

export const describeBatch = async ({ keywords, crop, district, quality }) => {
  if (!keywords?.trim() && !crop) throw new HttpError(400, 'Provide crop or keywords');
  const system = `You write warm, honest, attractive product descriptions for KrishiHaat harvest batch listings. Tone: trustworthy, farm-fresh, concise (2-3 short sentences, max 55 words). No emojis, no invented certifications or yields. Same language as the input keywords.`;
  const prompt = `Write a harvest batch description for:\nCrop: ${crop || 'farm produce'}\nDistrict: ${district || 'Bangladesh'}\nQuality/keywords: ${quality || ''} ${keywords || ''}`;
  return (await callGemini(system, prompt)).replace(/^["']|["']$/g, '');
};

export const priceSuggestion = async ({ crop, district, season }) => {
  if (!crop?.trim()) throw new HttpError(400, 'Crop is required');
  const batches = await Batch.find({ status: 'open', cropName: new RegExp(crop.trim(), 'i') }).lean();
  const prices = batches.map((b) => b.pricePerKg);
  const stats = prices.length
    ? {
        count: prices.length,
        min: Math.min(...prices),
        max: Math.max(...prices),
        avg: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
      }
    : { count: 0, min: 0, max: 0, avg: 0 };

  const system = `You are a practical agri-market advisor for KrishiHaat in Bangladesh. Suggest a fair BDT price per kg in 2-3 concise sentences, explaining the range briefly. Same language as input.`;
  const prompt = `Suggest a fair price per kg for ${crop}${district ? ` from ${district}` : ''}${season ? `, season: ${season}` : ''}. Current open KrishiHaat batches for this crop: ${stats.count ? `${stats.count} batches, min BDT ${stats.min}, avg BDT ${stats.avg}, max BDT ${stats.max}` : 'none listed'}. Give one recommended price.`;
  const suggestion = await callGemini(system, prompt);
  return { suggestion, stats };
};
