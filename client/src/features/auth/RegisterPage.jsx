import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ChevronRight, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { Button } from '../../components/ui/Button.jsx';
import { FormField } from '../../components/ui/FormField.jsx';
import { InlineAlert } from '../../components/ui/InlineAlert.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { useCurrentUser } from '../../hooks/useCurrentUser.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { isValidEmail } from '../../lib/validators.js';
import { AuthLayout } from './AuthLayout.jsx';
import { useInsideAuthLayout } from './authLayoutContext.js';

function countCharClasses(password) {
  let classes = 0;
  if (/[a-z]/.test(password)) classes += 1;
  if (/[A-Z]/.test(password)) classes += 1;
  if (/[0-9]/.test(password)) classes += 1;
  if (/[^A-Za-z0-9]/.test(password)) classes += 1;
  return classes;
}

export function RegisterPage() {
  useDocumentTitle('Create account');
  const navigate = useNavigate();
  const { register } = useCurrentUser();
  const insideLayout = useInsideAuthLayout();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  const validateForm = () => {
    const errors = {};
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2 || trimmedName.length > 80) {
      errors.name = 'Name must be 2–80 characters.';
    }
    if (
      !trimmedEmail ||
      trimmedEmail.length > 254 ||
      !isValidEmail(trimmedEmail)
    ) {
      errors.email = 'Enter a valid email address.';
    }
    if (password.length < 10 || password.length > 72) {
      errors.password = 'Password must be 10–72 characters.';
    } else if (countCharClasses(password) < 2) {
      errors.password =
        'Include at least two of: lowercase, uppercase, digit, or symbol.';
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    return errors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');

    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (errors.name) nameRef.current?.focus();
      else if (errors.email) emailRef.current?.focus();
      else if (errors.password) passwordRef.current?.focus();
      else if (errors.confirmPassword) confirmRef.current?.focus();
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(err?.message || 'Unable to create account. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const content = (
    <div className="space-y-6">
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
            Get started
          </p>
          <h1 className="font-serif text-3xl font-normal tracking-[-0.02em] text-[var(--text)]">
            Create account
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Create a workspace account to enqueue and track jobs.
          </p>
        </div>

        <div aria-live="polite">
          {serverError && <InlineAlert tone="error">{serverError}</InlineAlert>}
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormField
            label="Name"
            htmlFor="register-name"
            error={fieldErrors.name}
            required
          >
            <div className="relative">
              <User
                aria-hidden="true"
                className="pointer-events-none absolute left-0.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]"
              />
              <Input
                ref={nameRef}
                id="register-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                variant="underline"
                placeholder="Ada Lovelace"
                value={name}
                invalid={Boolean(fieldErrors.name)}
                aria-describedby={
                  fieldErrors.name ? 'register-name-error' : undefined
                }
                onChange={(e) => {
                  setName(e.target.value);
                  if (fieldErrors.name) {
                    setFieldErrors((prev) => ({ ...prev, name: undefined }));
                  }
                }}
                className="min-h-11 pl-6.5 text-sm"
              />
            </div>
          </FormField>

          <FormField
            label="Email"
            htmlFor="register-email"
            error={fieldErrors.email}
            required
          >
            <div className="relative">
              <Mail
                aria-hidden="true"
                className="pointer-events-none absolute left-0.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]"
              />
              <Input
                ref={emailRef}
                id="register-email"
                name="email"
                type="email"
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                variant="underline"
                placeholder="you@example.com"
                value={email}
                invalid={Boolean(fieldErrors.email)}
                aria-describedby={
                  fieldErrors.email ? 'register-email-error' : undefined
                }
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
                className="min-h-11 pl-6.5 text-sm"
              />
            </div>
          </FormField>

          <FormField
            label="Password"
            htmlFor="register-password"
            hint="Use 10–72 characters with at least two character classes."
            error={fieldErrors.password}
            required
          >
            <div className="relative">
              <Lock
                aria-hidden="true"
                className="pointer-events-none absolute left-0.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]"
              />
              <Input
                ref={passwordRef}
                id="register-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                variant="underline"
                placeholder="At least 10 characters"
                value={password}
                invalid={Boolean(fieldErrors.password)}
                aria-describedby={
                  fieldErrors.password
                    ? 'register-password-error'
                    : 'register-password-hint'
                }
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      password: undefined,
                    }));
                  }
                }}
                className="min-h-11 pl-6.5 pr-10 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="ql-press absolute right-0 top-0 inline-flex h-11 w-10 items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <Eye aria-hidden="true" className="h-4 w-4" />
                )}
              </button>
            </div>
          </FormField>

          <FormField
            label="Confirm password"
            htmlFor="register-confirm"
            error={fieldErrors.confirmPassword}
            required
          >
            <div className="relative">
              <Lock
                aria-hidden="true"
                className="pointer-events-none absolute left-0.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]"
              />
              <Input
                ref={confirmRef}
                id="register-confirm"
                name="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                variant="underline"
                placeholder="Repeat your password"
                value={confirmPassword}
                invalid={Boolean(fieldErrors.confirmPassword)}
                aria-describedby={
                  fieldErrors.confirmPassword
                    ? 'register-confirm-error'
                    : undefined
                }
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      confirmPassword: undefined,
                    }));
                  }
                }}
                className="min-h-11 pl-6.5 text-sm"
              />
            </div>
          </FormField>

          <Button
            type="submit"
            pill
            className="min-h-11 w-full"
            size="lg"
            loading={submitting}
          >
            <span>Create account</span>
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </Button>
        </form>

        <p className="text-center text-xs text-[var(--text-muted)]">
          Already registered?{' '}
          <Link
            to="/login"
            className="font-medium text-[var(--accent)] hover:underline"
          >
            Sign in
          </Link>
        </p>
    </div>
  );

  return insideLayout ? content : <AuthLayout mode="register">{content}</AuthLayout>;
}
