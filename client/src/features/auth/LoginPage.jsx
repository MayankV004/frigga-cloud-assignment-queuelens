import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Eye, EyeOff, Layers } from 'lucide-react';
import { Button } from '../../components/ui/Button.jsx';
import { FormField } from '../../components/ui/FormField.jsx';
import { InlineAlert } from '../../components/ui/InlineAlert.jsx';
import { useCurrentUser } from '../../hooks/useCurrentUser.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginPage() {
  useDocumentTitle('Sign in');
  const navigate = useNavigate();
  const { login } = useCurrentUser();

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
    if (!trimmedEmail || !EMAIL_RE.test(trimmedEmail)) {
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

  return (
    <main className="min-h-screen flex items-center justify-center bg-[var(--bg)] p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center justify-center gap-2 text-[var(--focus)]">
            <Layers aria-hidden="true" className="h-6 w-6" />
            <span className="text-xl font-semibold text-[var(--text)]">
              QueueLens
            </span>
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Background job control
          </p>
        </div>

        <section className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5">
          <h1 className="text-xl font-semibold text-[var(--text)]">
            Sign in to QueueLens
          </h1>

          {serverError && <InlineAlert tone="error">{serverError}</InlineAlert>}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <FormField
              label="Email address"
              htmlFor="login-email"
              error={fieldErrors.email}
              required
            >
              <input
                ref={emailRef}
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={
                  fieldErrors.email ? 'login-email-error' : undefined
                }
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
                className="w-full min-h-11 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] px-3 text-base text-[var(--text)]"
              />
            </FormField>

            <FormField
              label="Password"
              htmlFor="login-password"
              error={fieldErrors.password}
              required
            >
              <div className="relative">
                <input
                  ref={passwordRef}
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  aria-invalid={Boolean(fieldErrors.password)}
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
                  className="w-full min-h-11 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] pl-3 pr-11 text-base text-[var(--text)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0 top-0 inline-flex h-11 w-11 items-center justify-center rounded-r-[6px] text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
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
              className="w-full"
              size="lg"
              loading={submitting}
            >
              Continue
            </Button>
          </form>

          <p className="text-center text-sm text-[var(--text-muted)]">
            New to QueueLens?{' '}
            <Link
              to="/register"
              className="font-medium text-[var(--focus)] hover:underline"
            >
              Create an account
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
