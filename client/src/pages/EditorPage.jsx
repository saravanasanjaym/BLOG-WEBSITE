import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Save, Send, ArrowLeft } from 'lucide-react';
import api, { getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ImageUploader from '../components/ImageUploader';
import RichTextEditor from '../components/RichTextEditor';
import { BLOG_CATEGORIES } from '../utils/formatters';

export default function EditorPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(BLOG_CATEGORIES[0]);
  const [tagsInput, setTagsInput] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [coverPublicId, setCoverPublicId] = useState('');
  const [content, setContent] = useState('');

  const [loadingBlog, setLoadingBlog] = useState(isEditing);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEditing) return;
    let mounted = true;
    const loadExisting = async () => {
      try {
        const { data } = await api.get(`/blogs/${id}`);
        if (!mounted) return;
        const b = data.blog;
        if (b.author?._id !== user?._id && user?.role !== 'admin') {
          toast.error('You are not authorized to edit this article.');
          navigate('/dashboard');
          return;
        }
        setTitle(b.title || '');
        setDescription(b.description || '');
        setCategory(b.category || BLOG_CATEGORIES[0]);
        setTagsInput((b.tags || []).join(', '));
        setCoverImage(b.coverImage || '');
        setCoverPublicId(b.coverPublicId || '');
        setContent(b.content || '');
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Could not load article for editing.'));
        navigate('/dashboard');
      } finally {
        if (mounted) setLoadingBlog(false);
      }
    };
    loadExisting();
    return () => {
      mounted = false;
    };
  }, [id, isEditing, navigate, toast, user]);

  const handleSave = async (targetStatus) => {
    if (title.trim().length < 3) {
      toast.error('Please enter a title (at least 3 characters).');
      return;
    }
    if (description.trim().length < 10) {
      toast.error('Please enter a short description (at least 10 characters).');
      return;
    }
    const stripped = content.replace(/<[^>]+>/g, '').trim();
    if (!stripped) {
      toast.error('Please write some article content before saving.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        category,
        tags: tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        coverImage,
        coverPublicId,
        content,
        status: targetStatus
      };

      const { data } = isEditing
        ? await api.put(`/blogs/${id}`, payload)
        : await api.post('/blogs', payload);

      toast.success(
        targetStatus === 'published' ? 'Article published!' : 'Draft saved to your dashboard.'
      );
      if (targetStatus === 'published') {
        navigate(`/blog/${data.blog.slug || data.blog._id}`);
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not save article.'));
    } finally {
      setSaving(false);
    }
  };

  if (loadingBlog) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-14">
        <div className="h-10 w-64 bg-slate-200 rounded-xl animate-pulse mb-6" />
        <div className="h-96 bg-slate-200 rounded-2xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
          <h1 className="font-serif text-3xl font-bold text-slate-900">
            {isEditing ? 'Edit Article' : 'Write a New Story'}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('draft')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
          >
            <Save className="w-4 h-4" />
            Save Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('published')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 shadow-sm transition-colors"
          >
            <Send className="w-4 h-4" />
            {saving ? 'Saving...' : 'Publish'}
          </button>
        </div>
      </div>

      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm space-y-5">
          <div>
            <label htmlFor="blog-title" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Title
            </label>
            <input
              id="blog-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="A compelling headline for your story..."
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none font-serif text-xl font-bold text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="blog-desc" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Short Description / Summary
            </label>
            <textarea
              id="blog-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize what readers will learn (10–500 characters)..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="blog-cat" className="block text-sm font-semibold text-slate-700 mb-1.5">
                Category
              </label>
              <select
                id="blog-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-indigo-400 outline-none text-sm"
              >
                {BLOG_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="blog-tags" className="block text-sm font-semibold text-slate-700 mb-1.5">
                Tags <span className="text-slate-400 font-normal">(comma separated)</span>
              </label>
              <input
                id="blog-tags"
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="react, nodejs, architecture"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-400 outline-none text-sm"
              />
            </div>
          </div>

          <ImageUploader
            label="Cover Image"
            folder="covers"
            value={coverImage}
            onChange={(url, pubId) => {
              setCoverImage(url);
              setCoverPublicId(pubId);
            }}
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">Article Content</label>
          <RichTextEditor value={content} onChange={setContent} />
        </div>
      </div>
    </div>
  );
}
