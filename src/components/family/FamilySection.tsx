import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, Copy, Crown, Eye, LogOut, RefreshCw, ShieldAlert, UserMinus, Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { Badge } from '@/components/ui/misc';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { api, errorMessage } from '@/lib/api';
import { FAMILY_KEY, useAuth } from '@/hooks/useAuth';
import type { FamilyInfo, FamilyMember } from '@/lib/types';

/** Create / join / manage the family. Members can view (never edit) each other's data. */
export function FamilySection() {
  const { user, family, viewing, setViewing } = useAuth();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState<null | { kind: 'leave' } | { kind: 'remove'; member: FamilyMember } | { kind: 'rotate' }>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: FAMILY_KEY });
  const done = (msg: string) => async () => { toast.success(msg); setConfirm(null); await refresh(); };
  const fail = (e: unknown) => toast.error(errorMessage(e));

  const create = useMutation({ mutationFn: () => api.post<FamilyInfo>('/family', { name }), onSuccess: done('Family created'), onError: fail });
  const join = useMutation({ mutationFn: () => api.post<FamilyInfo>('/family/join', { inviteCode: code }), onSuccess: done('You joined the family'), onError: fail });
  const rename = useMutation({ mutationFn: (n: string) => api.put<FamilyInfo>('/family', { name: n }), onSuccess: done('Family renamed'), onError: fail });
  const leave = useMutation({
    mutationFn: () => api.post('/family/leave'),
    onSuccess: async () => { setViewing(null); await done('You left the family')(); },
    onError: fail,
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.del(`/family/members/${id}`),
    onSuccess: async (_d, id) => { if (viewing?.id === id) setViewing(null); await done('Member removed')(); },
    onError: fail,
  });
  const rotate = useMutation({ mutationFn: () => api.post<FamilyInfo>('/family/invite/regenerate'), onSuccess: done('New invite code generated'), onError: fail });

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { toast.error('Could not copy - select the code and copy it manually'); }
  };

  const privacy = (
    <p className="flex gap-2 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
      <span>Everyone in a family can see <b>all</b> of each other's data - purchases, every smoking entry, spending, analytics and goals. It is <b>view-only</b>: nobody can change anyone else's records. You can leave at any time and access ends immediately.</span>
    </p>
  );

  if (!family) {
    return (
      <Card>
        <CardHeader><div><CardTitle className="flex items-center gap-2"><Users className="h-4 w-4" /> Family</CardTitle><CardDescription className="mt-1">Share your data with family members and see theirs.</CardDescription></div></CardHeader>
        <CardContent className="space-y-4">
          {privacy}
          <div className="grid gap-4 md:grid-cols-2">
            <form className="space-y-3 rounded-xl border p-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) create.mutate(); }}>
              <p className="text-sm font-medium">Start a family</p>
              <Field label="Family name"><Input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sharma family" /></Field>
              <Button type="submit" loading={create.isPending} disabled={!name.trim()}>Create family</Button>
            </form>
            <form className="space-y-3 rounded-xl border p-4" onSubmit={(e) => { e.preventDefault(); if (code.trim()) join.mutate(); }}>
              <p className="text-sm font-medium">Join with an invite code</p>
              <Field label="Invite code" hint="Ask the family owner for their code."><Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={20} placeholder="ABCDE12345" autoCapitalize="characters" autoComplete="off" /></Field>
              <Button type="submit" variant="accent" loading={join.isPending} disabled={code.trim().length < 6}>Join family</Button>
            </form>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle className="flex items-center gap-2"><Users className="h-4 w-4" /> {family.name}</CardTitle>
          <CardDescription className="mt-1">{family.members.length} member{family.members.length > 1 ? 's' : ''} · everyone can view everyone's data (read-only).</CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={() => setConfirm({ kind: 'leave' })}><LogOut className="h-3.5 w-3.5" /> Leave family</Button>
      </CardHeader>
      <CardContent className="space-y-5">
        <ul className="divide-y rounded-xl border">
          {family.members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-4 py-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-semibold text-primary">{m.name.slice(0, 1).toUpperCase()}</span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 text-sm font-medium">
                  <span className="truncate">{m.name}</span>
                  {m.id === user.id && <Badge variant="muted">You</Badge>}
                  {m.isOwner && <Badge variant="warning"><Crown className="h-3 w-3" /> Owner</Badge>}
                </p>
                <p className="truncate text-xs text-muted-foreground">{m.email}</p>
              </div>
              {m.id !== user.id && (
                <div className="flex shrink-0 gap-1">
                  <Button size="sm" variant={viewing?.id === m.id ? 'default' : 'outline'} onClick={() => setViewing(viewing?.id === m.id ? null : m.id)}>
                    <Eye className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{viewing?.id === m.id ? 'Viewing' : 'View data'}</span>
                  </Button>
                  {family.isOwner && <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" aria-label={`Remove ${m.name}`} onClick={() => setConfirm({ kind: 'remove', member: m })}><UserMinus className="h-4 w-4" /></Button>}
                </div>
              )}
            </li>
          ))}
        </ul>

        {family.isOwner && (
          <div className="space-y-3 rounded-xl border p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Invite code</p>
                <p className="text-xs text-muted-foreground">Share it only with people you want to see all your data. Regenerate it any time to retire the old one.</p>
              </div>
              <div className="flex items-center gap-2">
                <code className="tabular rounded-lg bg-muted px-3 py-2 text-base font-semibold tracking-[0.2em]" aria-label="Invite code">{family.inviteCode}</code>
                <Button size="icon" variant="outline" aria-label="Copy invite code" onClick={() => family.inviteCode && copy(family.inviteCode)}>{copied ? <Check className="h-4 w-4 text-accent" /> : <Copy className="h-4 w-4" />}</Button>
                <Button size="icon" variant="outline" aria-label="Generate a new invite code" onClick={() => setConfirm({ kind: 'rotate' })}><RefreshCw className="h-4 w-4" /></Button>
              </div>
            </div>
            <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); const n = String(new FormData(e.currentTarget).get('name') ?? '').trim(); if (n && n !== family.name) rename.mutate(n); }}>
              <Field label="Family name" className="flex-1"><Input name="name" key={family.name} defaultValue={family.name} maxLength={60} /></Field>
              <Button type="submit" variant="secondary" loading={rename.isPending}>Rename</Button>
            </form>
          </div>
        )}
        {privacy}
      </CardContent>

      <ConfirmDialog
        open={confirm?.kind === 'leave'} onOpenChange={(o) => !o && setConfirm(null)} title="Leave this family?" confirmLabel="Leave" loading={leave.isPending}
        description="You will stop seeing everyone's data and they will stop seeing yours. Your own records are not deleted. You can rejoin later with an invite code." onConfirm={() => leave.mutate()} />
      <ConfirmDialog
        open={confirm?.kind === 'rotate'} onOpenChange={(o) => !o && setConfirm(null)} title="Generate a new invite code?" confirmLabel="Generate" destructive={false} loading={rotate.isPending}
        description="The current code stops working. People who already joined stay in the family." onConfirm={() => rotate.mutate()} />
      <ConfirmDialog
        open={confirm?.kind === 'remove'} onOpenChange={(o) => !o && setConfirm(null)} title={confirm?.kind === 'remove' ? `Remove ${confirm.member.name}?` : 'Remove member'} confirmLabel="Remove" loading={remove.isPending}
        description="They will no longer be able to see your family's data, and you will no longer see theirs. Their records are not deleted."
        onConfirm={() => confirm?.kind === 'remove' && remove.mutate(confirm.member.id)} />
    </Card>
  );
}
