import mongoose from 'mongoose';

/**
 * Establishes a connection to MongoDB using MONGO_URI from the environment.
 */
export async function connectDatabase() {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error('MONGO_URI environment variable is missing.');
  }

  try {
    const connection = await mongoose.connect(mongoUri);
    console.log(`[Database] Connected to MongoDB at ${connection.connection.host}`);
    return connection;
  } catch (error) {
    console.error(`[Database] Failed to connect to MongoDB: ${error.message}`);
    throw error;
  }
}
