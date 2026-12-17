import { getInitials } from '../utils/formatters';

export default function Avatar({ src, name = 'User', size = 'md', className = '' }) {
  const sizes = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-14 h-14 text-lg',
    xl: 'w-20 h-20 text-2xl'
  };

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`${sizes[size] || sizes.md} rounded-full object-cover border border-slate-200 bg-slate-100 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${sizes[size] || sizes.md} rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-white font-semibold flex items-center justify-center shrink-0 shadow-sm ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
