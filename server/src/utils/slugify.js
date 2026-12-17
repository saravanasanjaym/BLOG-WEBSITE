const crypto = require('crypto');

const slugify = (text = '') => {
  const base = text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return base || 'post';
};

const generateUniqueSlug = async (BlogModel, title, excludeId = null) => {
  const base = slugify(title).slice(0, 80);
  let candidate = base;
  const query = { slug: candidate };
  if (excludeId) query._id = { $ne: excludeId };

  const exists = await BlogModel.exists(query);
  if (!exists) return candidate;

  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base}-${suffix}`;
};

module.exports = {
  slugify,
  generateUniqueSlug
};
