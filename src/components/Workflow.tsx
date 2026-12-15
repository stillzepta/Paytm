'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';

type User = { sub: string; role: 'merchant' | 'admin'; email: string };
type Plan = { id: string; name: string; annualPaise: number; stockLimit: number; equipmentLimit: number; description: string; exclusions: string[]; excess: string };
type Policy = { id: string; plan_id: string; frequency: string; premium_paise: number; status: string; payment_status?: string; mandate_id?: string };
type Claim = { id: string; status: string; incident_type: string; description: string; merchant_name?: string; estimated_loss_paise: number; evidence?: { id: string; fileName: string }[] };
type Evidence = { storageRef: string; fileName: string; mimeType: string };
type ManualPayment = { id: string; policyId: string; merchantName: string; amountPaise: number; paymentReference: string; createdAt: string };

async function jsonRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: 'no-store' });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data as T;
}

const panel: React.CSSProperties = { background: 'white', border: '1px solid #dee5ef', borderRadius: 10, padding: 24, margin: '20px 0' };
const field: React.CSSProperties = { display: 'grid', gap: 7, margin: '12px 0', fontSize: 12 };

export default function Workflow() {
  const [user, setUser] = useState<User | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [supportedFrequencies, setSupportedFrequencies] = useState(['daily', 'weekly', 'monthly', 'yearly']);
  const [paymentProvider, setPaymentProvider] = useState('mock');
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [manualPayments, setManualPayments] = useState<ManualPayment[]>([]);
  const [upiReferenceInputs, setUpiReferenceInputs] = useState<Record<string, string>>({});
  const [upiPayment, setUpiPayment] = useState<{ id: string; policyId: string; reference: string; amountPaise: number; upiId: string; upiUrl: string } | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [frequency, setFrequency] = useState('monthly');
  const [selectedPlan, setSelectedPlan] = useState('');
  const [evidence, setEvidence] = useState<Evidence[]>([]);

  const refresh = useCallback(async (role: User['role']) => {
    if (role === 'merchant') {
      const [policyData, claimData] = await Promise.all([
        jsonRequest<{ policies: Policy[] }>('/api/policies'),
        jsonRequest<{ claims: Claim[] }>('/api/claims'),
      ]);
      setPolicies(policyData.policies);
      setClaims(claimData.claims);
    } else {
      const [claimData, paymentData] = await Promise.all([
        jsonRequest<{ claims: Claim[] }>('/api/admin/claims'),
        jsonRequest<{ payments: ManualPayment[] }>('/api/admin/upi-payments'),
      ]);
      setClaims(claimData.claims);
      setManualPayments(paymentData.payments);
    }
  }, []);

  useEffect(() => {
    let active = true;
    jsonRequest<{ user: User }>('/api/auth/me').then(async data => {
      if (!active) return;
      setUser(data.user);
      await refresh(data.user.role);
    }).catch(() => undefined);
    jsonRequest<{ plans: Plan[]; supportedFrequencies: string[]; paymentProvider: string }>('/api/plans').then(data => { if (active) { setPlans(data.plans); setSupportedFrequencies(data.supportedFrequencies); setPaymentProvider(data.paymentProvider); } }).catch(() => undefined);
    return () => { active = false; };
  }, [refresh]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const values = Object.fromEntries(new FormData(event.currentTarget));
      const result = await jsonRequest<{ user: User }>('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
      setUser(result.user); await refresh(result.user.role); setMessage('Signed in. Your demo workspace is ready.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Sign-in failed'); }
    finally { setBusy(false); }
  }

  async function signOut() {
    await fetch('/api/auth/logout', { method: 'POST' }); setUser(null); setPolicies([]); setClaims([]); setMessage('Signed out.');
  }

  async function choosePlan(planId: string) {
    setBusy(true); setError(''); setMessage('');
    try {
      await jsonRequest('/api/policies', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planId, frequency }) });
      await refresh('merchant'); setMessage('Plan saved. Review the payment amount and authorize demo AutoPay below.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save plan'); }
    finally { setBusy(false); }
  }

  async function authorize(policy: Policy) {
    setBusy(true); setError(''); setMessage('');
    try {
      if (paymentProvider === 'upi-manual') {
        const result = await jsonRequest<{ payment: { id: string; policyId: string; reference: string; amountPaise: number }; upiId: string; upiUrl: string }>('/api/payments/manual-upi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ policyId: policy.id }) });
        setUpiPayment({ ...result.payment, upiId: result.upiId, upiUrl: result.upiUrl });
        await refresh('merchant');
        setMessage('Payment request created. Verify the transfer in the receiving account before marking it paid.');
        return;
      }
      const result = await jsonRequest<{ mandate: { id: string }; authorizationUrl: string | null; authorization?: { action: string; fields: Record<string, string> } }>('/api/autopay/mandates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ policyId: policy.id, consent: true }) });
      if (result.authorization) {
        const form = document.createElement('form'); form.method = 'POST'; form.action = result.authorization.action;
        for (const [name, value] of Object.entries(result.authorization.fields)) { const input = document.createElement('input'); input.type = 'hidden'; input.name = name; input.value = value; form.appendChild(input); }
        document.body.appendChild(form); form.submit(); return;
      }
      await jsonRequest(`/api/autopay/mandates/${result.mandate.id}/activate`, { method: 'POST' });
      await jsonRequest(`/api/autopay/mandates/${result.mandate.id}/collect`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ success: true }) });
      await refresh('merchant'); setMessage('Demo AutoPay authorized and first premium simulated. No funds moved and no insurance cover was issued.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not authorize demo AutoPay'); }
    finally { setBusy(false); }
  }

  async function reviewUpiPayment(payment: ManualPayment, action: 'confirm' | 'reject') {
    setBusy(true); setError('');
    try {
      const upiReference = upiReferenceInputs[payment.id]?.trim();
      if (action === 'confirm' && !upiReference) throw new Error('Enter the transfer reference after checking your receiving account.');
      await jsonRequest(`/api/admin/upi-payments/${payment.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, upiReference }) });
      await refresh('admin'); setMessage(action === 'confirm' ? 'Transfer confirmed. Insurance cover still requires insurer issuance.' : 'Transfer marked unverified.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Payment review failed'); }
    finally { setBusy(false); }
  }

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError(''); setBusy(true);
    try {
      const uploaded: Evidence[] = [];
      for (const file of Array.from(files)) {
        const form = new FormData(); form.set('file', file);
        const result = await jsonRequest<{ evidence: Evidence }>('/api/evidence', { method: 'POST', body: form });
        uploaded.push(result.evidence);
      }
      setEvidence(current => [...current, ...uploaded]); setMessage(`${uploaded.length} evidence file(s) uploaded privately.`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Upload failed'); }
    finally { setBusy(false); }
  }

  async function submitClaim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const form = new FormData(event.currentTarget);
      const policyId = String(form.get('policyId'));
      await jsonRequest('/api/claims', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ policyId, incidentType: form.get('incidentType'), description: form.get('description'), incidentAt: new Date(String(form.get('incidentAt'))).toISOString(), estimatedLossPaise: Math.round(Number(form.get('loss')) * 100), evidence }) });
      setEvidence([]); event.currentTarget.reset(); await refresh('merchant'); setMessage('Claim submitted. An administrator will review it and update its status here.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Claim submission failed'); }
    finally { setBusy(false); }
  }

  async function review(claim: Claim, action: string) {
    setBusy(true); setError('');
    try {
      await jsonRequest(`/api/admin/claims/${claim.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, note: action === 'approve' ? 'Reviewed in demo workspace' : undefined, payoutReference: action === 'mark_paid' ? `DEMO-${claim.id}` : undefined }) });
      await refresh('admin'); setMessage(`Claim moved to ${action.replaceAll('_', ' ')}.`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Review update failed'); }
    finally { setBusy(false); }
  }

  return <section style={panel} id="journey">
    <p className="eyebrow">MERCHANT JOURNEY · DEMO MODE</p>
    <h2>Choose, pay, and claim</h2>
    <p>All payments and coverage below are simulated. The demo does not debit a Paytm account or issue an insurance policy.</p>
    {!user ? <form onSubmit={signIn} style={{ maxWidth: 460 }}>
      <h3>Sign in to continue</h3>
      <label style={field}>Email<input name="email" type="email" required placeholder="merchant@example.test"/></label>
      <label style={field}>Password<input name="password" type="password" required/></label>
      <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in to demo workspace'}</button>
      <p className="hint">Use the local demo credentials configured by the project owner.</p>
    </form> : <>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}><span>Signed in as <strong>{user.email}</strong> · {user.role}</span><button type="button" onClick={signOut}>Sign out</button></div>
      {user.role === 'merchant' ? <>
        <form onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); try { await jsonRequest('/api/merchant/profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: f.get('name'), type: f.get('type'), city: f.get('city') }) }); setMessage('Shop profile saved.'); } catch (x) { setError(x instanceof Error ? x.message : 'Profile save failed'); } finally { setBusy(false); } }}>
          <h3>1 · Shop profile</h3>
          <div className="row"><label style={field}>Shop name<input name="name" required maxLength={100} placeholder="Sharma Kirana Store"/></label><label style={field}>City<input name="city" required minLength={2} placeholder="Jaipur"/></label></div>
          <label style={field}>Business type<select name="type"><option value="kirana">Kirana / grocery</option><option value="salon">Salon</option><option value="retail">Other retail</option></select></label>
          <button disabled={busy}>Save shop profile</button>
        </form>
        <div>
          <h3>2 · Choose sample cover and payment schedule</h3>
          <p>Illustrative products only. Premium is estimated from the annual sample price.</p>
          <label style={field}>Payment frequency<select value={frequency} onChange={e => setFrequency(e.target.value)}>{supportedFrequencies.map(value => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}</select></label>
          <div className="plan-grid">{plans.map(plan => { const amount = frequency === 'daily' ? Math.ceil(plan.annualPaise / 365) : frequency === 'weekly' ? Math.ceil(plan.annualPaise * 7 / 365) : frequency === 'monthly' ? Math.ceil(plan.annualPaise / 12) : plan.annualPaise; return <article key={plan.id}><h3>{plan.name}</h3><strong>₹{(amount / 100).toFixed(2)} / {frequency}</strong><p>{plan.description}</p><small>Exclusions: {plan.exclusions.join(', ')}. {plan.excess}. Sample only.</small><button type="button" disabled={busy} aria-pressed={selectedPlan === plan.id} onClick={() => { setSelectedPlan(plan.id); void choosePlan(plan.id); }}>Choose sample plan</button></article>; })}</div>
        </div>
        <div><h3>3 · Authorize AutoPay and simulate first premium</h3>
          {policies.length ? policies.map(policy => { const plan = plans.find(item => item.id === policy.plan_id); return <article key={policy.id}><strong>{plan?.name || policy.plan_id}</strong><p>₹{(policy.premium_paise / 100).toFixed(2)} / {policy.frequency} · cover: {policy.status} · payment: {policy.payment_status || 'unpaid'}</p>{policy.status !== 'active' && policy.payment_status !== 'paid' && <button type="button" disabled={busy} onClick={() => void authorize(policy)}>{paymentProvider === 'upi-manual' ? 'Create one-time UPI payment' : 'I consent · authorize AutoPay'}</button>}{upiPayment?.policyId === policy.id && <div><p>Pay ₹{(upiPayment.amountPaise / 100).toFixed(2)} to <strong>{upiPayment.upiId}</strong> using reference <strong>{upiPayment.reference}</strong>.</p><a href={upiPayment.upiUrl}>Open your UPI app to pay →</a><p className="hint">Payment stays pending until the account owner verifies the incoming transfer.</p></div>}</article>; }) : <p>Choose a sample plan to continue.</p>}
        </div>
        <form onSubmit={submitClaim}>
          <h3>4 · Submit a claim</h3>
          <label style={field}>Covered policy<select name="policyId" required>{policies.filter(p => p.status === 'active').map(p => <option key={p.id} value={p.id}>{plans.find(x => x.id === p.plan_id)?.name} · {p.status}</option>)}</select></label>
          <div className="row"><label style={field}>Incident type<input name="incidentType" required minLength={2} maxLength={100} placeholder="Fire, theft, device damage"/></label><label style={field}>Incident date and time<input name="incidentAt" required type="datetime-local"/></label></div>
          <label style={field}>What happened?<textarea name="description" required minLength={10} maxLength={3000} rows={4} placeholder="Describe the incident and damage"/></label>
          <label style={field}>Estimated loss (₹)<input name="loss" required type="number" min="0" step="0.01"/></label>
          <label style={field}>Photos or video · up to 10 files, max 15 MB each<input type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4" onChange={e => void upload(e.target.files)}/></label>
          {evidence.length > 0 && <p>{evidence.length} verified file(s) ready: {evidence.map(x => x.fileName).join(', ')}</p>}
          <button disabled={busy || evidence.length === 0}>Submit claim for review</button>
        </form>
        <div><h3>5 · Claim status</h3>{claims.length ? claims.map(claim => <article key={claim.id}><strong>{claim.incident_type} · {claim.status}</strong><p>{claim.description}</p><small>Claim {claim.id} · estimated loss ₹{(claim.estimated_loss_paise / 100).toFixed(2)}</small></article>) : <p>No claims submitted yet.</p>}</div>
      </> : <div><h3>Admin · payment verification</h3><p>Confirm a transfer only after checking the credit in your UPI/bank account. Screenshots and payer-entered references are not proof.</p>{manualPayments.length ? manualPayments.map(payment => <article key={payment.id}><strong>{payment.merchantName} · ₹{(payment.amountPaise / 100).toFixed(2)}</strong><p>Reference {payment.paymentReference} · requested {new Date(payment.createdAt).toLocaleString()}</p><label style={field}>Bank/UPI transfer reference (UTR)<input value={upiReferenceInputs[payment.id] || ''} onChange={e => setUpiReferenceInputs(v => ({ ...v, [payment.id]: e.target.value }))} minLength={6} maxLength={100} placeholder="Enter only after verifying the credit"/></label><div style={{ display: 'flex', gap: 8 }}><button disabled={busy} onClick={() => void reviewUpiPayment(payment, 'confirm')}>Confirm received</button><button disabled={busy} onClick={() => void reviewUpiPayment(payment, 'reject')}>Reject / not received</button></div></article>) : <p>No UPI transfers are awaiting verification.</p>}<h3>Claim review and payout status</h3>{claims.length ? claims.map(claim => <article key={claim.id}><strong>{claim.merchant_name} · {claim.incident_type} · {claim.status}</strong><p>{claim.description}</p><p>Loss estimate ₹{(claim.estimated_loss_paise / 100).toFixed(2)}</p>{claim.evidence?.map(file => <p key={file.id}><a href={`/api/evidence/${file.id}`} target="_blank" rel="noreferrer">View {file.fileName}</a></p>)}<div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{claim.status === 'submitted' && <button disabled={busy} onClick={() => void review(claim, 'start_review')}>Start review</button>}{claim.status === 'in_review' && <><button disabled={busy} onClick={() => void review(claim, 'approve')}>Approve</button><button disabled={busy} onClick={() => void review(claim, 'reject')}>Reject</button><button disabled={busy} onClick={() => void review(claim, 'request_information')}>Request information</button></>}{claim.status === 'approved' && <button disabled={busy} onClick={() => void review(claim, 'start_payout')}>Start payout</button>}{claim.status === 'payout_processing' && <button disabled={busy} onClick={() => void review(claim, 'mark_paid')}>Mark paid (demo)</button>}</div></article>) : <p>No claims are waiting for review.</p>}</div>}
      {message && <p role="status">{message}</p>}
    </>}
    {error && <p role="alert" className="error">{error}</p>}
  </section>;
}
