/**
 * Local verification server runner using mongodb-memory-server
 * ONLY for local development/E2E testing when no external MONGODB_URI is supplied.
 */
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('./app');
const connectDB = require('./config/db');
const env = require('./config/env');
const User = require('./models/User');
const Blog = require('./models/Blog');

const startLocalVerificationServer = async () => {
  const mongod = await MongoMemoryServer.create({
    instance: { launchTimeout: 30000 }
  });
  const uri = mongod.getUri();
  await connectDB(uri);
  console.log('Local verification MongoDB started:', uri);

  // Seed a local admin account for E2E verification (non-production only)
  const adminEmail = process.env.LOCAL_ADMIN_EMAIL || 'admin@inkwell.local';
  const adminPass = process.env.LOCAL_ADMIN_PASSWORD || 'AdminPass123!';
  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: 'Inkwell Admin',
      email: adminEmail,
      password: adminPass,
      role: 'admin',
      bio: 'Platform moderator and editorial lead.'
    });
  }

  const existingCount = await Blog.countDocuments();
  if (existingCount === 0) {
    await Blog.create([
      {
        title: 'Building Production-Grade MERN Applications',
        slug: 'building-production-grade-mern-applications',
        description:
          'Architectural patterns for authentication, indexing, sanitization, and scalable deployments.',
        content:
          '<h2>Core Architecture</h2><p>Shipping a reliable full-stack application requires clean boundaries between validation, business logic, and persistence.</p><blockquote>Security and observability are foundational, not afterthoughts.</blockquote><ul><li>Validate inputs at the API boundary</li><li>Sanitize user-authored HTML</li><li>Index common query paths</li></ul>',
        category: 'Engineering',
        tags: ['mern', 'architecture', 'mongodb'],
        status: 'published',
        readingTime: 3,
        author: admin._id,
        publishedAt: new Date(Date.now() - 86400000)
      },
      {
        title: 'Editorial Typography for Modern Web Reading',
        slug: 'editorial-typography-for-modern-web-reading',
        description:
          'Pairing serif headlines with readable sans-serif UI chrome to keep long-form articles effortless.',
        content:
          '<h2>Hierarchy & Rhythm</h2><p>Great reading experiences rely on generous line height, restrained measure, and clear visual contrast.</p><p>Keep paragraph widths around 65 characters for optimal eye tracking.</p>',
        category: 'Design',
        tags: ['typography', 'ui', 'design'],
        status: 'published',
        readingTime: 2,
        author: admin._id,
        publishedAt: new Date()
      }
    ]);
  }

  const port = env.port || 5000;
  const server = app.listen(port, () => {
    console.log(`Local E2E backend listening on http://localhost:${port}`);
  });

  const shutdown = async () => {
    server.close();
    await mongod.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

startLocalVerificationServer().catch((err) => {
  console.error('Failed to start local verification server:', err);
  process.exit(1);
});
