import { usersCol } from '../../lib/db.js';
import { signToken } from '../../lib/jwt.js';
import { HttpError, cleanImage } from '../../lib/http.js';

const safe = (u) => {
  const { password, ...rest } = u;
  return { ...rest, _id: String(u._id), id: String(u._id) };
};

export const getMe = (dbUser) => safe(dbUser);

export const updateMe = async (dbUser, body) => {
  const allowed = ['name', 'phone', 'district', 'address', 'farmName'];
  const updates = {};
  for (const key of allowed) {
    if (body[key] !== undefined) updates[key] = String(body[key] ?? '').trim();
  }
  if (body.image !== undefined) updates.image = cleanImage(body.image, { maxLength: 600000 });
  if (updates.name !== undefined && !updates.name) throw new HttpError(400, 'Name cannot be empty');
  updates.updatedAt = new Date();
  await usersCol().updateOne({ _id: dbUser._id }, { $set: updates });
  const fresh = await usersCol().findOne({ _id: dbUser._id });
  return { user: safe(fresh), token: signToken(fresh) };
};
