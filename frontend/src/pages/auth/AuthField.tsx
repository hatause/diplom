import type { ComponentProps } from 'react';
import type { LucideIcon } from 'lucide-react';

type Props = ComponentProps<'input'> & { icon: LucideIcon; label: string };

export function AuthField({ icon: Icon, label, ...props }: Props) {
  return (
    <label className="auth-field">
      {label}
      <span>
        <Icon size={17} aria-hidden="true" />
        <input {...props} className="input-glass" />
      </span>
    </label>
  );
}
