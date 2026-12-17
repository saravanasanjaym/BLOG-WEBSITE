# Inkwell — Full-Stack Multi-User Blogging Platform

A production-ready MERN (MongoDB, Express.js, React, Node.js) multi-author blogging platform with JWT authentication, TipTap rich-text editing, Cloudinary image uploads, social interactions (likes, comments, author follows), search and discovery, personalized creator dashboards, and role-based administrator moderation.

---

## Tech Stack

- **Frontend (`client/`)**: React 18, Vite, Tailwind CSS, React Router, Axios, TipTap Rich-Text Editor, DOMPurify, Lucide Icons
- **Backend (`server/`)**: Node.js, Express.js, Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, `sanitize-html`, `helmet`, `express-rate-limit`, `multer`, Cloudinary SDK, Nodemailer
- **Database**: MongoDB Atlas
- **Media Storage**: Cloudinary
- **Hosting**: Vercel (Frontend) & Render (Backend)

---

## Features

- **Public Reading & Discovery**: Browse published articles, read full posts without logging in, search by title/content/tags/author, filter by category and tag, sort by latest/popular/oldest, and paginate results.
- **Authentication & Security**: User registration, login, logout, persistent JWT sessions, forgot/reset password flow, password change, bcrypt hashing (12 rounds), rate limiting, CORS allowlist, Helmet headers, and HTML XSS sanitization.
- **Rich-Text Blogging & Drafts**: Create, edit, save as draft, publish, or delete personal posts with headings, bold/italic/underline, lists, links, blockquotes, code blocks, and cover/inline image uploads.
- **Social Engagement**: Like/unlike articles, post/edit/delete comments, follow/unfollow authors, view followers/following lists, share article links, and report inappropriate content.
- **Creator & Admin Dashboards**: Real-time database stats for published/draft counts, likes, comments, views, and followers; plus an Admin Console for user management, blog moderation, and report resolution.

---

## Local Installation & Setup

### 1. Clone the repository

```bash
git clone https://github.com/saravanasanjaym/BLOG-WEBSITE.git
cd BLOG-WEBSITE
```

### 2. Configure environment variables

Copy the example environment files and fill in your credentials:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Required backend variables (`server/.env`):
- `PORT=5000`
- `NODE_ENV=development`
- `MONGODB_URI=` (your MongoDB Atlas connection string)
- `JWT_SECRET=` (a secure random 64+ character string)
- `CLIENT_URL=http://localhost:5173`
- `CLOUDINARY_CLOUD_NAME=`, `CLOUDINARY_API_KEY=`, `CLOUDINARY_API_SECRET=`

Required frontend variables (`client/.env`):
- `VITE_API_URL=http://localhost:5000/api`

### 3. Install dependencies & run

```bash
# Terminal 1 — Backend API
cd server
npm install
npm run dev

# Terminal 2 — Frontend App
cd client
npm install
npm run dev
```

### 4. Bootstrap an Admin user (optional)

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env`, then run:

```bash
cd server
npm run seed:admin
```

### 5. Run automated backend tests

```bash
cd server
npm test
```

---

## REST API Documentation

Base URL: `/api`

| Group | Method & Endpoint | Access | Description |
| --- | --- | --- | --- |
| **Health** | `GET /health` | Public | Server & database health check |
| **Auth** | `POST /auth/register` | Public | Register a new user account |
| | `POST /auth/login` | Public | Authenticate user & issue JWT |
| | `POST /auth/logout` | Public | Clear authentication cookie |
| | `GET /auth/me` | Protected | Get authenticated user profile |
| | `POST /auth/forgot-password` | Public | Request password reset token |
| | `POST /auth/reset-password/:token` | Public | Reset password with token |
| | `PUT /auth/change-password` | Protected | Update current password |
| **Blogs** | `GET /blogs` | Public | List/search/filter/paginate published blogs |
| | `GET /blogs/categories` | Public | Categories & popular tags with counts |
| | `GET /blogs/suggestions` | Public | Search autocomplete suggestions |
| | `GET /blogs/my` | Protected | List current user's published & draft blogs |
| | `GET /blogs/:idOrSlug` | Public/Owner | Read article by ID or slug |
| | `POST /blogs` | Protected | Create draft or published blog |
| | `PUT /blogs/:id` | Owner/Admin | Update blog |
| | `DELETE /blogs/:id` | Owner/Admin | Delete blog & cascade related records |
| | `POST /blogs/:id/like` | Protected | Toggle like on published blog |
| | `POST /blogs/:id/report` | Protected | Report blog for moderation |
| **Comments** | `GET /blogs/:blogId/comments` | Public | Paginated comments for a blog |
| | `POST /blogs/:blogId/comments` | Protected | Add comment |
| | `PUT /comments/:id` | Owner | Edit own comment |
| | `DELETE /comments/:id` | Owner/Admin | Delete comment |
| **Users** | `GET /users/dashboard` | Protected | Creator dashboard statistics & activity |
| | `PUT /users/profile` | Protected | Update name, bio, and avatar |
| | `GET /users/:id` | Public | Public author profile & published posts |
| | `POST /users/:id/follow` | Protected | Follow or unfollow author |
| | `GET /users/:id/followers` | Public | List author's followers |
| | `GET /users/:id/following` | Public | List accounts author follows |
| **Upload** | `POST /upload/image` | Protected | Upload validated image to Cloudinary |
| **Admin** | `GET /admin/stats` | Admin | Platform-wide counts & metrics |
| | `GET /admin/users` | Admin | List & search users |
| | `PATCH /admin/users/:id` | Admin | Suspend/reinstate or change role |
| | `DELETE /admin/users/:id` | Admin | Delete user & content |
| | `GET /admin/blogs` | Admin | List all blogs across statuses |
| | `PATCH /admin/blogs/:id/status` | Admin | Publish or unpublish any blog |
| | `DELETE /admin/blogs/:id` | Admin | Remove inappropriate blog |
| | `GET /admin/reports` | Admin | View moderation reports queue |
| | `PATCH /admin/reports/:id` | Admin | Resolve, dismiss, or unpublish reported blog |

---

## Deployment Guide

### Backend on Render
1. Create a **Web Service** on Render pointing to `saravanasanjaym/BLOG-WEBSITE` with **Root Directory** set to `server` (or deploy using `render.yaml`).
2. Build Command: `npm install`, Start Command: `npm start`, Health Check Path: `/api/health`.
3. Set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` (your Vercel frontend URL), `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.

### Frontend on Vercel
1. Import `saravanasanjaym/BLOG-WEBSITE` in Vercel with **Root Directory** set to `client`.
2. Framework Preset: `Vite`.
3. Set `VITE_API_URL=https://<your-render-service>.onrender.com/api`.
4. `client/vercel.json` handles SPA client-side routing rewrites automatically.
