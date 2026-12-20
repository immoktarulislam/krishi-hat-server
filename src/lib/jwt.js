import jwt from 'jsonwebtoken';

export const signToken = (user) =>
  jwt.sign(
    {
      id: String(user._id || user.id),
      email: user.email,
      role: user.role || 'user',
      name: user.name,
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

export const verifyJwt = (token) => jwt.verify(token, process.env.JWT_SECRET);
