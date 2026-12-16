import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Eye, EyeOff, Layers } from 'lucide-react';
import { Button } from '../../components/ui/Button.jsx';
import { FormField } from '../../components/ui/FormField.jsx';
import { InlineAlert } from '../../components/ui/InlineAlert.jsx';
import { useCurrentUser } from '../../hooks/useCurrentUser.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
    if (!trimmedEmail || trimmedEmail.length > 254 || !EMAIL_RE.test(trimmedEmail)) {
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
            Create your QueueLens account
          </p>
        </div>

        <section className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5">
          <h1 className="text-xl font-semibold text-[var(--text)]">
            Create account
          </h1>

          {serverError && <InlineAlert tone="error">{serverError}</InlineAlert>}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <FormField
              label="Name"
              htmlFor="register-name"
              error={fieldErrors.name}
              required
            >
              <input
                ref={nameRef}
                id="register-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                value={name}
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={
                  fieldErrors.name ? 'register-name-error' : undefined
                }
                onChange={(e) => {
                  setName(e.target.value);
                  if (fieldErrors.name) {
                    setFieldErrors((prev) => ({ ...prev, name: undefined }));
                  }
                }}
                className="w-full min-h-11 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] px-3 text-base text-[var(--text)]"
              />
            </FormField>

            <FormField
              label="Email"
              htmlFor="register-email"
              error={fieldErrors.email}
              required
            >
              <input
                ref={emailRef}
                id="register-email"
                name="email"
                type="email"
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={
                  fieldErrors.email ? 'register-email-error' : undefined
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
              htmlFor="register-password"
              hint="Use 10–72 characters with at least two character classes."
              error={fieldErrors.password}
              required
            >
              <div className="relative">
                <input
                  ref={passwordRef}
                  id="register-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={password}
                  aria-invalid={Boolean(fieldErrors.password)}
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

            <FormField
              label="Confirm password"
              htmlFor="register-confirm"
              error={fieldErrors.confirmPassword}
              required
            >
              <input
                ref={confirmRef}
                id="register-confirm"
                name="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={confirmPassword}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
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
                className="w-full min-h-11 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] px-3 text-base text-[var(--text)]"
              />
            </FormField>

            <Button
              type="submit"
              className="w-full"
              size="lg"
              loading={submitting}
            >
              Create account
            </Button>
          </form>

          <p className="text-center text-sm text-[var(--text-muted)]">
            Already registered?{' '}
            <Link
              to="/login"
              className="font-medium text-[var(--focus)] hover:underline"
            >
              Sign in
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
