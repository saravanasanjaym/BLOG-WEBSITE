import { useRef, useState } from 'react';
import { ImagePlus, Trash2, UploadCloud } from 'lucide-react';
import { uploadImageFile, getApiErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export default function ImageUploader({
  value = '',
  onChange,
  folder = 'covers',
  label = 'Cover Image',
  compact = false
}) {
  const inputRef = useRef(null);
  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleFile = async (file) => {
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      toast.error('Please upload a JPEG, PNG, WebP, or GIF image.');
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      toast.error('Image size must be 5 MB or smaller.');
      return;
    }

    setUploading(true);
    setProgress(10);
    try {
      const data = await uploadImageFile(file, folder, setProgress);
      onChange(data.url, data.publicId || '');
      toast.success('Image uploaded successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to upload image.'));
    } finally {
      setUploading(false);
      setProgress(0);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      {label && <label className="block text-sm font-semibold text-slate-700">{label}</label>}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {value ? (
        <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 group">
          <img
            src={value}
            alt="Uploaded preview"
            className={compact ? 'w-28 h-28 object-cover rounded-2xl' : 'w-full h-56 object-cover'}
          />
          <div className="mt-2 flex items-center gap-2 p-2.5 bg-white border-t border-slate-100">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              Replace
            </button>
            <button
              type="button"
              onClick={() => onChange('', '')}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className={`w-full border-2 border-dashed border-slate-300 hover:border-indigo-400 hover:bg-indigo-50/30 rounded-2xl transition-all flex flex-col items-center justify-center text-center ${
            compact ? 'p-4' : 'p-8'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-2.5">
            <UploadCloud className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-slate-800">
            {uploading ? `Uploading (${progress}%)...` : 'Click to upload an image'}
          </p>
          <p className="text-xs text-slate-500 mt-1">JPEG, PNG, WebP, or GIF up to 5 MB</p>
        </button>
      )}

      {uploading && (
        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-indigo-600 transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
}
