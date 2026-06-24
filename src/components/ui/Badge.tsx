'use client';

interface BadgeProps {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'pending';
  size?: 'sm' | 'md';
  pulse?: boolean;
  children: React.ReactNode;
}

const variantClasses = {
  default: 'bg-surface-100 text-surface-700',
  success: 'bg-success-50 text-success-700',
  warning: 'bg-warning-50 text-warning-600',
  danger: 'bg-danger-50 text-danger-600',
  info: 'bg-info-50 text-info-500',
  pending: 'bg-primary-50 text-primary-700',
};

const sizeClasses = {
  sm: 'px-2 py-0.5 text-xs',
  md: 'px-2.5 py-1 text-xs',
};

export default function Badge({
  variant = 'default',
  size = 'sm',
  pulse = false,
  children,
}: BadgeProps) {
  return (
    <span
      className={`
        inline-flex items-center font-medium rounded-full
        ${variantClasses[variant]}
        ${sizeClasses[size]}
        ${pulse ? 'animate-pulse-subtle' : ''}
      `}
    >
      {pulse && (
        <span className="relative flex h-2 w-2 mr-1.5">
          <span
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
              variant === 'warning' ? 'bg-warning-400' : 'bg-primary-400'
            }`}
          />
          <span
            className={`relative inline-flex rounded-full h-2 w-2 ${
              variant === 'warning' ? 'bg-warning-500' : 'bg-primary-500'
            }`}
          />
        </span>
      )}
      {children}
    </span>
  );
}
