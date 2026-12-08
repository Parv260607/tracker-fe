import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Flame } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/form';
import { api, errorMessage, getToken, setToken } from '@/lib/api';
import type { User } from '@/lib/types';
import { useQueryClient } from '@tanstack/react-query';
import { ME_KEY } from '@/hooks/useAuth';

const schema = z.object({
  name: z.string().trim().max(80).optional(),
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(8, 'At least 8 characters'),
  inviteCode: z.string().trim().max(20).optional(),
});
type Values = z.infer<typeof schema>;

export default function Login() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const nav = useNavigate();
  const qc = useQueryClient();
  const { register, handleSubmit, formState: { errors, isSubmitting }, setError } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: import.meta.env.DEV ? 'demo@example.com' : '', password: import.meta.env.DEV ? 'password123' : '' },
  });
  if (getToken()) return <Navigate to="/" replace />;

  const onSubmit = async (v: Values) => {
    if (mode === 'register' && !v.name?.trim()) return setError('name', { message: 'Enter your name' });
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const res = await api.post<{ token: string; user: User }>(mode === 'login' ? '/auth/login' : '/auth/register',
        mode === 'login' ? { email: v.email, password: v.password } : { name: v.name, email: v.email, password: v.password, timezone: tz, ...(v.inviteCode?.trim() ? { inviteCode: v.inviteCode.trim().toUpperCase() } : {}) });
      setToken(res.token);
      qc.setQueryData(ME_KEY, res.user);
      nav('/', { replace: true });
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div className="grid min-h-dvh place-items-center p-4">
      <Card className="w-full max-w-sm">
        <CardContent className="space-y-6 p-7">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-primary to-accent text-primary-foreground"><Flame className="h-6 w-6" /></div>
            <div>
              <h1 className="text-xl font-semibold">Smoke Tracker</h1>
              <p className="text-sm text-muted-foreground">{mode === 'login' ? 'Sign in to your private log' : 'Create your private account'}</p>
            </div>
          </div>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {mode === 'register' && <Field label="Name" error={errors.name?.message}><Input autoComplete="name" {...register('name')} /></Field>}
            <Field label="Email" error={errors.email?.message}><Input type="email" autoComplete="email" {...register('email')} /></Field>
            <Field label="Password" error={errors.password?.message}><Input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} {...register('password')} /></Field>
            {mode === 'register' && (
              <Field label="Family invite code (optional)" hint="Got a code from a family member? Enter it to join their family now."><Input autoComplete="off" autoCapitalize="characters" maxLength={20} placeholder="e.g. NL67Q2FHGK" {...register('inviteCode')} /></Field>
            )}
            <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>{mode === 'login' ? 'Sign in' : 'Create account'}</Button>
          </form>
          <button className="w-full text-center text-sm text-muted-foreground hover:text-foreground" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
            {mode === 'login' ? "No account yet? Create one" : 'Have an account? Sign in'}
          </button>
          {import.meta.env.DEV && mode === 'login' && <p className="text-center text-xs text-muted-foreground">Demo data: demo@example.com / password123</p>}
        </CardContent>
      </Card>
    </div>
  );
}
