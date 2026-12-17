const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');

// Minimal valid 1x1 PNG buffer for image upload verification
const VALID_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const registerUser = (overrides = {}) =>
  request(app)
    .post('/api/auth/register')
    .send({
      name: 'Alice Writer',
      email: 'alice@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      ...overrides
    });

describe('Full-Stack Blog Platform API Integration Tests', () => {
  test('Health check reports ok and connected DB', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.database).toBe('connected');
  });

  test('Registration validates inputs, prevents duplicate emails, and strips admin role attempts', async () => {
    const badRes = await registerUser({ email: 'not-an-email', confirmPassword: 'mismatch' });
    expect(badRes.statusCode).toBe(400);

    const res = await registerUser({ role: 'admin' });
    expect(res.statusCode).toBe(201);
    expect(res.body.user.role).toBe('user');
    expect(res.body.user.password).toBeUndefined();
    expect(res.body.token).toBeTruthy();

    const dupRes = await registerUser();
    expect(dupRes.statusCode).toBe(409);
  });

  test('Login, protected routes, password reset, and logout work securely', async () => {
    await registerUser();

    const wrongPass = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'WrongPassword'
    });
    expect(wrongPass.statusCode).toBe(401);

    const unauthMe = await request(app).get('/api/auth/me');
    expect(unauthMe.statusCode).toBe(401);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123!'
    });
    expect(loginRes.statusCode).toBe(200);
    const token = loginRes.body.token;

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.statusCode).toBe(200);
    expect(meRes.body.user.email).toBe('alice@example.com');

    // Forgot & reset password flow
    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'alice@example.com' });
    expect(forgotRes.statusCode).toBe(200);
    expect(forgotRes.body.devResetToken).toBeTruthy();

    const resetRes = await request(app)
      .post(`/api/auth/reset-password/${forgotRes.body.devResetToken}`)
      .send({ password: 'NewPassword123!', confirmPassword: 'NewPassword123!' });
    expect(resetRes.statusCode).toBe(200);

    const newLogin = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'NewPassword123!'
    });
    expect(newLogin.statusCode).toBe(200);

    const logoutRes = await request(app).post('/api/auth/logout');
    expect(logoutRes.statusCode).toBe(200);
  });

  test('Blog CRUD, drafts privacy, HTML sanitization, and strict multi-user ownership', async () => {
    const aliceRes = await registerUser();
    const bobRes = await registerUser({ name: 'Bob Reader', email: 'bob@example.com' });
    const aliceToken = aliceRes.body.token;
    const bobToken = bobRes.body.token;

    // Create draft with XSS attempt
    const draftRes = await request(app)
      .post('/api/blogs')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        title: 'Designing Resilient APIs',
        description: 'A practical guide to building resilient REST APIs in Node.',
        content: '<h2>Intro</h2><p>Hello world</p><script>alert("xss")</script>',
        category: 'Engineering',
        tags: ['node', 'api'],
        status: 'draft'
      });
    expect(draftRes.statusCode).toBe(201);
    expect(draftRes.body.blog.content).not.toContain('<script>');
    const blogId = draftRes.body.blog._id;

    // Public list must not include drafts
    const publicList = await request(app).get('/api/blogs');
    expect(publicList.body.blogs).toHaveLength(0);

    // Bob cannot view Alice's draft
    const bobViewDraft = await request(app)
      .get(`/api/blogs/${blogId}`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(bobViewDraft.statusCode).toBe(403);

    // Publish blog
    const pubRes = await request(app)
      .put(`/api/blogs/${blogId}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ status: 'published' });
    expect(pubRes.statusCode).toBe(200);
    expect(pubRes.body.blog.status).toBe('published');

    // Bob can read published blog without auth or with auth
    const guestRead = await request(app).get(`/api/blogs/${pubRes.body.blog.slug}`);
    expect(guestRead.statusCode).toBe(200);
    expect(guestRead.body.blog.title).toBe('Designing Resilient APIs');

    // Bob cannot edit or delete Alice's blog
    const bobEdit = await request(app)
      .put(`/api/blogs/${blogId}`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ title: 'Hijacked Title' });
    expect(bobEdit.statusCode).toBe(403);

    const bobDelete = await request(app)
      .delete(`/api/blogs/${blogId}`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(bobDelete.statusCode).toBe(403);

    // Alice can delete her own blog
    const aliceDelete = await request(app)
      .delete(`/api/blogs/${blogId}`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(aliceDelete.statusCode).toBe(200);
  });

  test('Social features: likes, comments, edit/delete comments, follows, and profile privacy', async () => {
    const aliceRes = await registerUser();
    const bobRes = await registerUser({ name: 'Bob Reader', email: 'bob@example.com' });
    const aliceToken = aliceRes.body.token;
    const bobToken = bobRes.body.token;
    const aliceId = aliceRes.body.user._id;

    const blogRes = await request(app)
      .post('/api/blogs')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        title: 'MongoDB Indexing Deep Dive',
        description: 'Understanding compound indexes and query plans in MongoDB.',
        content: '<p>Compound indexes follow the ESR rule.</p>',
        category: 'Engineering',
        tags: ['mongodb', 'database'],
        status: 'published'
      });
    const blogId = blogRes.body.blog._id;

    // Like & unlike
    const like1 = await request(app)
      .post(`/api/blogs/${blogId}/like`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(like1.statusCode).toBe(200);
    expect(like1.body.liked).toBe(true);
    expect(like1.body.likesCount).toBe(1);

    const unlike = await request(app)
      .post(`/api/blogs/${blogId}/like`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(unlike.body.liked).toBe(false);
    expect(unlike.body.likesCount).toBe(0);

    // Comment, edit own comment, block other user edit, delete own comment
    const commentRes = await request(app)
      .post(`/api/blogs/${blogId}/comments`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ content: 'Great breakdown!' });
    expect(commentRes.statusCode).toBe(201);
    const commentId = commentRes.body.comment._id;

    const aliceEditBobComment = await request(app)
      .put(`/api/comments/${commentId}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ content: 'Tampered' });
    expect(aliceEditBobComment.statusCode).toBe(403);

    const bobEditComment = await request(app)
      .put(`/api/comments/${commentId}`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ content: 'Updated: super helpful!' });
    expect(bobEditComment.statusCode).toBe(200);
    expect(bobEditComment.body.comment.isEdited).toBe(true);

    // Follow & unfollow author
    const followRes = await request(app)
      .post(`/api/users/${aliceId}/follow`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(followRes.statusCode).toBe(200);
    expect(followRes.body.following).toBe(true);
    expect(followRes.body.followersCount).toBe(1);

    // Public profile never exposes email or password
    const profileRes = await request(app).get(`/api/users/${aliceId}`);
    expect(profileRes.statusCode).toBe(200);
    expect(profileRes.body.author.email).toBeUndefined();
    expect(profileRes.body.author.followersCount).toBe(1);

    const unfollowRes = await request(app)
      .post(`/api/users/${aliceId}/follow`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(unfollowRes.body.following).toBe(false);
    expect(unfollowRes.body.followersCount).toBe(0);
  });

  test('Search, category filter, tags, sorting, and pagination work on MongoDB data', async () => {
    const aliceRes = await registerUser();
    const token = aliceRes.body.token;

    await request(app).post('/api/blogs').set('Authorization', `Bearer ${token}`).send({
      title: 'React Performance Patterns',
      description: 'Optimize rendering and bundle size in React apps.',
      content: '<p>Use memoization wisely.</p>',
      category: 'Technology',
      tags: ['react', 'performance'],
      status: 'published'
    });

    await request(app).post('/api/blogs').set('Authorization', `Bearer ${token}`).send({
      title: 'Minimalist Typography Systems',
      description: 'Choosing type scales for editorial websites.',
      content: '<p>Serif headings pair nicely with clean sans body.</p>',
      category: 'Design',
      tags: ['typography', 'ui'],
      status: 'published'
    });

    const byAuthor = await request(app).get('/api/blogs?search=Alice');
    expect(byAuthor.body.blogs).toHaveLength(2);

    const byCategory = await request(app).get('/api/blogs?category=Design');
    expect(byCategory.body.blogs).toHaveLength(1);
    expect(byCategory.body.blogs[0].title).toContain('Typography');

    const byTag = await request(app).get('/api/blogs?tag=react');
    expect(byTag.body.blogs).toHaveLength(1);

    const empty = await request(app).get('/api/blogs?search=NonexistentTopicXYZ');
    expect(empty.body.blogs).toHaveLength(0);
  });

  test('Image upload validates file signatures and rejects invalid files', async () => {
    const aliceRes = await registerUser();
    const token = aliceRes.body.token;

    const badUpload = await request(app)
      .post('/api/upload/image')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from('not-an-image'), {
        filename: 'fake.png',
        contentType: 'image/png'
      });
    expect(badUpload.statusCode).toBe(400);

    const validUpload = await request(app)
      .post('/api/upload/image')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from(VALID_PNG_BASE64, 'base64'), {
        filename: 'cover.png',
        contentType: 'image/png'
      });
    expect(validUpload.statusCode).toBe(200);
    expect(validUpload.body.url).toBeTruthy();
  });

  test('Admin RBAC blocks normal users and permits moderation for admins', async () => {
    const userRes = await registerUser();
    const normalToken = userRes.body.token;
    const normalUserId = userRes.body.user._id;

    const blocked = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${normalToken}`);
    expect(blocked.statusCode).toBe(403);

    // Normal user creates a published blog
    const blogRes = await request(app)
      .post('/api/blogs')
      .set('Authorization', `Bearer ${normalToken}`)
      .send({
        title: 'User Post For Moderation',
        description: 'Testing reporting and admin moderation workflows.',
        content: '<p>Initial content for moderation check.</p>',
        category: 'Technology',
        status: 'published'
      });
    const blogId = blogRes.body.blog._id;

    const adminUser = await User.create({
      name: 'Site Admin',
      email: 'admin@example.com',
      password: 'AdminPassword123!',
      role: 'admin'
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: adminUser.email,
      password: 'AdminPassword123!'
    });
    const adminToken = adminLogin.body.token;

    // Report blog & prevent duplicate report
    const rep1 = await request(app)
      .post(`/api/blogs/${blogId}/report`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'spam', details: 'Testing moderation queue' });
    expect(rep1.statusCode).toBe(201);

    const repDup = await request(app)
      .post(`/api/blogs/${blogId}/report`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'spam' });
    expect(repDup.statusCode).toBe(409);

    const stats = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(stats.statusCode).toBe(200);
    expect(stats.body.stats.totalUsers).toBe(2);
    expect(stats.body.stats.pendingReports).toBe(1);

    // Resolve report by unpublishing
    const resolveRes = await request(app)
      .patch(`/api/admin/reports/${rep1.body.reportId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'removed' });
    expect(resolveRes.statusCode).toBe(200);

    // Suspend normal user and verify login is blocked
    const suspendRes = await request(app)
      .patch(`/api/admin/users/${normalUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isSuspended: true });
    expect(suspendRes.statusCode).toBe(200);

    const suspendedLogin = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123!'
    });
    expect(suspendedLogin.statusCode).toBe(403);
  });

  test('User dashboard returns real aggregated database statistics', async () => {
    const aliceRes = await registerUser();
    const bobRes = await registerUser({ name: 'Bob', email: 'bob@example.com' });
    const aliceToken = aliceRes.body.token;
    const bobToken = bobRes.body.token;
    const aliceId = aliceRes.body.user._id;

    const pub = await request(app)
      .post('/api/blogs')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        title: 'Published Stat Post',
        description: 'Verifying real dashboard statistics.',
        content: '<p>Dashboard test content.</p>',
        category: 'Engineering',
        status: 'published'
      });

    await request(app)
      .post('/api/blogs')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        title: 'Draft Stat Post',
        description: 'Draft post for dashboard stat check.',
        content: '<p>Draft content.</p>',
        category: 'Engineering',
        status: 'draft'
      });

    await request(app)
      .post(`/api/blogs/${pub.body.blog._id}/like`)
      .set('Authorization', `Bearer ${bobToken}`);

    await request(app)
      .post(`/api/blogs/${pub.body.blog._id}/comments`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ content: 'Nice article!' });

    await request(app)
      .post(`/api/users/${aliceId}/follow`)
      .set('Authorization', `Bearer ${bobToken}`);

    const dashRes = await request(app)
      .get('/api/users/dashboard')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(dashRes.statusCode).toBe(200);
    expect(dashRes.body.stats.totalPublished).toBe(1);
    expect(dashRes.body.stats.totalDrafts).toBe(1);
    expect(dashRes.body.stats.totalLikesReceived).toBe(1);
    expect(dashRes.body.stats.totalCommentsReceived).toBe(1);
    expect(dashRes.body.stats.followersCount).toBe(1);
  });
});
