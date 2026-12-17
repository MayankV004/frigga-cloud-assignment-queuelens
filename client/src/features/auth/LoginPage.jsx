import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ChevronRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { Button } from '../../components/ui/Button.jsx';
import { FormField } from '../../components/ui/FormField.jsx';
import { InlineAlert } from '../../components/ui/InlineAlert.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { useCurrentUser } from '../../hooks/useCurrentUser.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { isValidEmail } from '../../lib/validators.js';
import { AuthLayout } from './AuthLayout.jsx';
import { useInsideAuthLayout } from './authLayoutContext.js';

export function LoginPage() {
  useDocumentTitle('Sign in');
  const navigate = useNavigate();
  const { login } = useCurrentUser();
  const insideLayout = useInsideAuthLayout();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const validateForm = () => {
    const errors = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !isValidEmail(trimmedEmail)) {
      errors.email = 'Enter a valid email address.';
    }
    if (!password) {
      errors.password = 'Enter your password.';
    }
    return errors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');

    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (errors.email) {
        emailRef.current?.focus();
      } else if (errors.password) {
        passwordRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err?.status === 401) {
        setServerError('Email or password is incorrect.');
      } else {
        setServerError(err?.message || 'Unable to sign in. Try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const content = (
    <div className="space-y-6">
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
            Welcome back
          </p>
          <h1 className="font-serif text-3xl font-normal tracking-[-0.02em] text-[var(--text)]">
            Sign in to QueueLens
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Inspect active queues, retry timelines, and dead letters.
          </p>
        </div>

        <div aria-live="polite">
          {serverError && <InlineAlert tone="error">{serverError}</InlineAlert>}
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <FormField
            label="Email address"
            htmlFor="login-email"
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
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                variant="underline"
                placeholder="you@example.com"
                value={email}
                invalid={Boolean(fieldErrors.email)}
                aria-describedby={
                  fieldErrors.email ? 'login-email-error' : undefined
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
            htmlFor="login-password"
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
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                variant="underline"
                placeholder="Enter your password"
                value={password}
                invalid={Boolean(fieldErrors.password)}
                aria-describedby={
                  fieldErrors.password ? 'login-password-error' : undefined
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

          <Button
            type="submit"
            pill
            className="min-h-11 w-full"
            size="lg"
            loading={submitting}
          >
            <span>Continue</span>
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </Button>
        </form>

        <p className="text-center text-xs text-[var(--text-muted)]">
          New to QueueLens?{' '}
          <Link
            to="/register"
            className="font-medium text-[var(--accent)] hover:underline"
          >
            Create an account
          </Link>
        </p>
    </div>
  );

  return insideLayout ? content : <AuthLayout mode="login">{content}</AuthLayout>;
}
