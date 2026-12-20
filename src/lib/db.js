import mongoose from 'mongoose';
import { ObjectId } from 'mongodb';

// BetterAuth owns the `user` collection; we read/update it directly.
export const usersCol = () => mongoose.connection.db.collection('user');

export const findUserByEmail = (email) => usersCol().findOne({ email });

export const findUserById = (id) => {
  try {
    return usersCol().findOne({ _id: new ObjectId(id) });
  } catch {
    return null;
  }
};

export const toId = (id) => {
  try {
    return new ObjectId(String(id));
  } catch {
    return null;
  }
};
