const app = require('./app');
const env = require('./config/env');
const connectDB = require('./config/db');

const startServer = async () => {
  try {
    if (!env.jwtSecret) {
      throw new Error('JWT_SECRET must be defined in production.');
    }

    await connectDB(env.mongoUri);
    console.log('Connected to MongoDB');

    app.listen(env.port, () => {
      console.log(`Inkwell API server listening on port ${env.port} (${env.nodeEnv})`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
};

startServer();
