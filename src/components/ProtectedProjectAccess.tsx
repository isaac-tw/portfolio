import { type FormEventHandler } from 'react';

export type AccessState = 'checking' | 'locked' | 'submitting' | 'loading' | 'unavailable';

interface ProtectedProjectAccessProps {
  state: AccessState;
  password: string;
  error: string;
  onPasswordChange: (password: string) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
}

export default function ProtectedProjectAccess({
  state,
  password,
  error,
  onPasswordChange,
  onSubmit
}: ProtectedProjectAccessProps) {
  return (
    <section className='protected-project'>
      {state === 'checking' && <p role='status'>Checking access…</p>}
      {state === 'loading' && <p role='status'>Opening project…</p>}
      {state === 'unavailable' && (
        <p role='alert'>This project is temporarily unavailable. Please try again later.</p>
      )}
      {(state === 'locked' || state === 'submitting') && (
        <form onSubmit={onSubmit}>
          <h2>Password protected project</h2>
          <p>Enter the password to view this project.</p>
          <label htmlFor='protected-project-password'>Password</label>
          <div className='protected-project__controls'>
            <input
              id='protected-project-password'
              type='password'
              autoComplete='current-password'
              maxLength={256}
              required
              value={password}
              onChange={event => onPasswordChange(event.target.value)}
              disabled={state === 'submitting'}
            />
            <button type='submit' disabled={state === 'submitting'}>
              {state === 'submitting' ? 'Checking…' : 'View project'}
            </button>
          </div>
          {error && <p role='alert'>{error}</p>}
        </form>
      )}
    </section>
  );
}
