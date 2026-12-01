'use client';

import React, { forwardRef, useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, ArrowRight, Check, Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { GithubLogo, GoogleLogo } from '@phosphor-icons/react';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

type IconType = React.ComponentType<{ className?: string }>;

/* ----------------------------------------------------------------------- */
/* Field (floating label, Habitly obsidian inset surface)                  */
/* ----------------------------------------------------------------------- */

export interface FieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'placeholder'> {
  label: string;
  icon: IconType;
  error?: string;
  right?: React.ReactNode;
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, icon: Icon, error, right, className, id, ...props },
  ref
) {
  const auto = useId();
  const inputId = id ?? auto;

  return (
    <div>
      <div
        className={cx(
          'group relative rounded-[16px] border bg-black/25 transition-all duration-200',
          'focus-within:border-[#a8fe43]/60 focus-within:bg-black/35 focus-within:shadow-[0_0_0_3px_rgba(168,254,67,0.12)]',
          error
            ? 'border-red-500/50'
            : 'border-[rgba(232,255,241,0.1)] hover:border-[rgba(232,255,241,0.2)]'
        )}
      >
        <Icon className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[rgba(232,255,241,0.4)] transition-colors group-focus-within:text-[#a8fe43]" />
        <input
          ref={ref}
          id={inputId}
          placeholder=" "
          aria-invalid={!!error}
          className={cx(
            'peer h-[46px] w-full rounded-[14px] bg-transparent pb-0.5 pl-11 pr-11 pt-4 text-[14.5px] text-[#e8fff1] outline-none placeholder:text-transparent',
            'autofill:shadow-[inset_0_0_0_100px_#0e1015] autofill:[-webkit-text-fill-color:#e8fff1]',
            className
          )}
          {...props}
        />
        <label
          htmlFor={inputId}
          className={cx(
            'pointer-events-none absolute left-11 top-1/2 -translate-y-1/2 text-[14.5px] text-[rgba(232,255,241,0.45)] transition-all duration-200',
            'peer-focus:top-[12px] peer-focus:text-[10.5px] peer-focus:font-medium peer-focus:text-[#a8fe43]',
            'peer-[:not(:placeholder-shown)]:top-[12px] peer-[:not(:placeholder-shown)]:text-[10.5px] peer-[:not(:placeholder-shown)]:font-medium peer-[:not(:placeholder-shown)]:text-[rgba(232,255,241,0.64)]'
          )}
        >
          {label}
        </label>
        {right && <div className="absolute right-2.5 top-1/2 -translate-y-1/2">{right}</div>}
      </div>

      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            initial={{ opacity: 0, height: 0, y: -4 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-1.5 flex items-center gap-1.5 overflow-hidden px-1 text-xs text-red-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
});

export const PasswordField = forwardRef<HTMLInputElement, Omit<FieldProps, 'type' | 'right' | 'icon'>>(
  function PasswordField(props, ref) {
    const [show, setShow] = useState(false);
    return (
      <Field
        ref={ref}
        icon={Lock}
        type={show ? 'text' : 'password'}
        right={
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? 'Hide password' : 'Show password'}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[rgba(232,255,241,0.45)] transition hover:bg-[rgba(232,255,241,0.08)] hover:text-[#e8fff1]"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        }
        {...props}
      />
    );
  }
);

/* ----------------------------------------------------------------------- */
/* Password strength                                                       */
/* ----------------------------------------------------------------------- */

export function getStrength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) s++;
  return s; // 0..4
}

const STRENGTH_LABEL = ['Too short', 'Weak', 'Okay', 'Good', 'Strong'];
const STRENGTH_COLOR = ['#ef4444', '#f97316', '#eab308', '#3ae484', '#a8fe43'];

export function PasswordStrength({ password }: { password: string }) {
  if (!password) return null;
  const s = getStrength(password);
  return (
    <div className="mt-3 px-1">
      <div className="flex gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-[rgba(232,255,241,0.08)]">
            <motion.div
              className="h-full rounded-full"
              initial={false}
              animate={{ width: i < s ? '100%' : '0%', backgroundColor: STRENGTH_COLOR[s] }}
              transition={{ duration: 0.3 }}
            />
          </div>
        ))}
      </div>
      <p className="mt-1.5 text-xs font-medium" style={{ color: STRENGTH_COLOR[s] }}>
        {STRENGTH_LABEL[s]}
        {s < 3 && (
          <span className="font-normal text-[rgba(232,255,241,0.45)]">
            {' '}
            · use 8+ characters, mixed case and a number
          </span>
        )}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------- */
/* Checkbox (matches Habitly squircle checkbox)                            */
/* ----------------------------------------------------------------------- */

export function Checkbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex cursor-pointer select-none items-center gap-2.5 text-[13px] text-[rgba(232,255,241,0.64)]">
      <input
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span
        className={cx(
          'flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[6px] border transition-all peer-focus-visible:outline-2 peer-focus-visible:outline-[#a8fe43] peer-focus-visible:outline-offset-2',
          checked
            ? 'border-[#a8fe43] bg-[#a8fe43]'
            : 'border-[rgba(232,255,241,0.22)] bg-black/25 hover:border-[rgba(232,255,241,0.35)]'
        )}
      >
        <motion.span initial={false} animate={{ scale: checked ? 1 : 0 }} transition={{ type: 'spring', stiffness: 500, damping: 25 }}>
          <Check className="h-3.5 w-3.5 text-[#07140c]" strokeWidth={3.5} />
        </motion.span>
      </span>
      <span className="leading-snug">{children}</span>
    </label>
  );
}

/* ----------------------------------------------------------------------- */
/* Buttons & misc (matches .hb-btn-primary & .hb-btn-ghost)                */
/* ----------------------------------------------------------------------- */

export function SubmitButton({ loading, children }: { loading?: boolean; children: React.ReactNode }) {
  return (
    <motion.button
      type="submit"
      disabled={loading}
      whileTap={{ scale: 0.985 }}
      style={{
        backgroundImage: 'linear-gradient(135deg, #b4ff3a 0%, #3ae484 58%, #14b87e 100%)',
        backgroundColor: '#3ae484',
      }}
      className="group relative flex h-11 w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-[14px] text-[15px] font-semibold text-[#07140c] transition hover:brightness-105 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-75"
    >
      <span className="relative flex items-center gap-2">
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <>
            {children}
            <ArrowRight className="h-[18px] w-[18px] transition-transform duration-200 group-hover:translate-x-1" />
          </>
        )}
      </span>
    </motion.button>
  );
}

export function SocialButtons({
  onGoogle,
  onGithub,
}: {
  onGoogle?: () => void;
  onGithub?: () => void;
}) {
  const base =
    'flex h-11 cursor-pointer items-center justify-center gap-2.5 rounded-[13px] border border-[rgba(232,255,241,0.16)] bg-[rgba(232,255,241,0.03)] text-sm font-semibold text-[#e8fff1] transition hover:border-[rgba(232,255,241,0.28)] hover:bg-[rgba(232,255,241,0.08)] active:translate-y-px';
  return (
    <div className="grid grid-cols-2 gap-3">
      <button type="button" onClick={onGoogle} className={base}>
        <GoogleLogo size={19} color="#a8fe43" weight="bold" />
        Google
      </button>
      <button type="button" onClick={onGithub} className={base}>
        <GithubLogo size={19} color="#a8fe43" weight="bold" />
        GitHub
      </button>
    </div>
  );
}

export function Divider({ children }: { children: React.ReactNode }) {
  return (
    <div className="my-3 flex items-center gap-3 font-[family-name:var(--font-mono)] text-[10.5px] font-medium uppercase tracking-[0.16em] text-[rgba(232,255,241,0.4)]">
      <span className="h-px flex-1 bg-[rgba(232,255,241,0.08)]" />
      {children}
      <span className="h-px flex-1 bg-[rgba(232,255,241,0.08)]" />
    </div>
  );
}

export function FormHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-3.5">
      <h2 className="font-[family-name:var(--font-display)] text-[26px] font-semibold leading-tight tracking-[-0.025em] text-[#e8fff1]">
        {title}
      </h2>
      <p className="mt-1 text-sm text-[rgba(232,255,241,0.64)]">{subtitle}</p>
    </div>
  );
}

export function FormError({ message }: { message?: string | null }) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="overflow-hidden"
        >
          <div className="mb-4 flex items-start gap-2.5 rounded-[14px] border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {message}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
