'use client';

import { useState } from 'react';
import { toast } from '../../hooks/useToast';
import {
  AdminButton,
  adminFormFieldHeightClass,
  adminFormLabelClass,
} from '../admin';

type EscuelaAccess = {
  vigente?: boolean;
  assigned?: boolean;
  latest?: {
    startsAt?: string | null;
    accessStartsAt?: string | null;
    assessmentOpensAt?: string | null;
    expiresAt?: string | null;
    status?: string | null;
    source?: string | null;
    durationKind?: string | null;
  } | null;
};

type WelcomeMail = {
  kind?: string | null;
  status?: string | null;
  email?: string | null;
  sentAt?: string | null;
  lastAttemptAt?: string | null;
  error?: string | null;
} | null;

function welcomeMailLabel(mail: WelcomeMail) {
  if (!mail?.status) return 'Todavía no hay un mail de bienvenida registrado.';
  const when = mail.sentAt || mail.lastAttemptAt;
  const date = when ? new Date(when).toLocaleString('es-AR') : '';
  const kind =
    mail.kind === 'invite' ? 'invitación' : mail.kind === 'renewal' ? 'renovación' : 'bienvenida';
  if (mail.status === 'dry_run') return `Mail de ${kind} registrado en modo prueba${date ? ` · ${date}` : ''}.`;
  if (mail.status === 'sent') return `Mail de ${kind} enviado${date ? ` · ${date}` : ''}.`;
  if (mail.status === 'failed') return `El mail de ${kind} falló${date ? ` · ${date}` : ''}. Se puede reintentar.`;
  if (mail.status === 'pending') return `Mail de ${kind} pendiente.`;
  return `Mail de ${kind}: ${mail.status}.`;
}

const fieldClass = `${adminFormFieldHeightClass} text-gray-900 bg-white placeholder:text-gray-500`;
const selectClass = `${adminFormFieldHeightClass} text-gray-900 bg-white`;

export default function AdminGrantEscuelaAccess() {
  const [email, setEmail] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [userLabel, setUserLabel] = useState<string | null>(null);
  const [access, setAccess] = useState<EscuelaAccess | null>(null);
  const [welcomeMail, setWelcomeMail] = useState<WelcomeMail>(null);
  const [pendingInvite, setPendingInvite] = useState(false);
  const [resending, setResending] = useState(false);
  const [bulkSendMail, setBulkSendMail] = useState(false);
  const [durationKind, setDurationKind] = useState<
    'mensual' | 'formacion' | 'anual' | 'personalizada' | 'indefinida'
  >('formacion');
  const [accessStartsAt, setAccessStartsAt] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [assessmentOpensAt, setAssessmentOpensAt] = useState('');
  const [source, setSource] = useState<'manual' | 'acuerdo_historico'>('manual');
  const [submitting, setSubmitting] = useState(false);
  const [bulkEmails, setBulkEmails] = useState('');
  const [bulkPreview, setBulkPreview] = useState<{
    rows: { email: string; status: string; name?: string; message: string }[];
    summary: {
      total: number;
      ready: number;
      alreadyHasAccess: number;
      missingAccount: number;
      pendingInvite: number;
      invalid: number;
    };
    window?: {
      startsAt?: string;
      accessStartsAt?: string;
      assessmentOpensAt?: string;
      expiresAt?: string | null;
    };
  } | null>(null);
  const [bulkResults, setBulkResults] = useState<
    { email: string; status: string; ok: boolean; message: string }[] | null
  >(null);
  const [bulkLoading, setBulkLoading] = useState(false);

  const lookup = async () => {
    const normalized = email.trim().toLowerCase();
    if (!normalized) {
      toast.error('Ingresá un email');
      return;
    }
    setLookupLoading(true);
    try {
      const response = await fetch(
        `/api/admin/grant-escuela-access?email=${encodeURIComponent(normalized)}`,
        { credentials: 'include', cache: 'no-store' }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || 'No se pudo buscar');
      setWelcomeMail(data.welcomeMail || null);
      setPendingInvite(Boolean(data.pendingInvite));
      if (!data.user) {
        setUserLabel(null);
        setAccess(null);
        toast.warning(
          data.pendingInvite
            ? 'No hay cuenta todavía. Hay una invitación pendiente para ese email.'
            : 'No hay un usuario registrado con ese email.'
        );
        return;
      }
      setUserLabel(`${data.user.name || 'Sin nombre'} (${data.user.email})`);
      setAccess(data.access || null);
    } catch (error) {
      console.error(error);
      toast.error('Error al buscar el usuario');
    } finally {
      setLookupLoading(false);
    }
  };

  const postAction = async (action: 'grant' | 'extend' | 'renew') => {
    setSubmitting(true);
    try {
      const response = await fetch('/api/admin/grant-escuela-access', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          action,
          durationKind,
          startsAt: startsAt || undefined,
          expiresAt: expiresAt || undefined,
          accessStartsAt: accessStartsAt || undefined,
          assessmentOpensAt: assessmentOpensAt || undefined,
          source,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        toast.error(data?.error || 'No se pudo actualizar el acceso');
        return;
      }
      toast.success(data.message);
      await lookup();
    } catch {
      toast.error('Error al actualizar el acceso');
    } finally {
      setSubmitting(false);
    }
  };

  const revoke = async () => {
    if (!window.confirm(`¿Revocar el acceso a la Escuela de ${email.trim().toLowerCase()}?`)) return;
    setSubmitting(true);
    try {
      const response = await fetch('/api/admin/grant-escuela-access', {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        toast.error(data?.error || 'No se pudo revocar');
        return;
      }
      toast.success(data.message);
      await lookup();
    } catch {
      toast.error('Error al revocar el acceso');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mt-8 space-y-5 rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
      <div>
        <h2 className="text-[16px] font-semibold text-[var(--admin-fg)]">Acceso a la Escuela</h2>
        <p className="mt-1 text-[12px] text-[var(--admin-muted)]">
          Otorgá, consultá, extendé, renová o revocá el acceso aunque la persona haya comprado solo
          Cuerpo Autónomo. No se crea una compra ficticia.
        </p>
      </div>

      <div>
        <label htmlFor="escuela-grant-email" className={adminFormLabelClass}>
          Email del usuario
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="escuela-grant-email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setUserLabel(null);
              setAccess(null);
              setWelcomeMail(null);
              setPendingInvite(false);
            }}
            placeholder="persona@correo.com"
            className={fieldClass}
          />
          <AdminButton type="button" onClick={lookup} loading={lookupLoading}>
            Buscar
          </AdminButton>
        </div>
        {userLabel ? (
          <p className="mt-2 text-[12px] text-[var(--admin-success)]">Encontrado: {userLabel}</p>
        ) : null}
        {access?.latest ? (
          <p className="mt-2 text-[12px] text-[var(--admin-muted)]">
            Estado: {access.vigente ? 'vigente' : access.assigned ? 'asignado, todavía no empieza' : access.latest.status || 'sin acceso'}
            {access.latest.source ? ` · origen ${access.latest.source}` : ''}
            {access.latest.durationKind ? ` · ${access.latest.durationKind}` : ''}
            {access.latest.accessStartsAt
              ? ` · acceso ${new Date(access.latest.accessStartsAt).toLocaleDateString('es-AR')}`
              : ''}
            {access.latest.startsAt
              ? ` · formación ${new Date(access.latest.startsAt).toLocaleDateString('es-AR')}`
              : ''}
            {access.latest.assessmentOpensAt
              ? ` · evaluación ${new Date(access.latest.assessmentOpensAt).toLocaleDateString('es-AR')}`
              : ''}
            {access.latest.expiresAt
              ? ` · vence ${new Date(access.latest.expiresAt).toLocaleDateString('es-AR')}`
              : access.vigente
                ? ' · sin vencimiento'
                : ''}
          </p>
        ) : null}
        {userLabel || pendingInvite || welcomeMail ? (
          <div className="mt-3 space-y-2">
            <p className="text-[12px] text-[var(--admin-muted)]">{welcomeMailLabel(welcomeMail)}</p>
            <div className="flex flex-wrap gap-2">
              <AdminButton
                type="button"
                loading={resending}
                onClick={async () => {
                  const normalized = email.trim().toLowerCase();
                  if (!normalized) {
                    toast.error('Ingresá un email');
                    return;
                  }
                  setResending(true);
                  try {
                    const response = await fetch('/api/admin/escuela-welcome-mail', {
                      method: 'POST',
                      credentials: 'include',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ email: normalized }),
                    });
                    const data = await response.json().catch(() => null);
                    if (!response.ok) {
                      toast.error(data?.error || 'No se pudo reenviar el mail');
                      return;
                    }
                    toast.success(data.message);
                    await lookup();
                  } catch {
                    toast.error('Error al reenviar el mail');
                  } finally {
                    setResending(false);
                  }
                }}
              >
                Reenviar bienvenida
              </AdminButton>
              <a
                href="/api/admin/escuela-welcome-mail?kind=welcome"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center text-[12px] text-[var(--admin-fg)] underline"
              >
                Ver plantilla de bienvenida
              </a>
              <a
                href="/api/admin/escuela-welcome-mail?kind=invite"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center text-[12px] text-[var(--admin-fg)] underline"
              >
                Ver plantilla de invitación
              </a>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-[12px] text-[var(--admin-muted)]">
            La plantilla vive en el servicio de correos. En desarrollo el envío queda en modo prueba.{' '}
            <a
              href="/api/admin/escuela-welcome-mail?kind=welcome"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              Ver bienvenida
            </a>
            {' · '}
            <a
              href="/api/admin/escuela-welcome-mail?kind=invite"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              Ver invitación
            </a>
          </p>
        )}
      </div>

      <div>
        <p className={adminFormLabelClass}>Duración</p>
        <div className="grid grid-cols-2 gap-1.5 md:grid-cols-5">
          {(
            [
              ['mensual', 'Mensual'],
              ['formacion', 'Formación'],
              ['anual', 'Anual'],
              ['personalizada', 'Personalizada'],
              ['indefinida', 'Indefinida'],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className={`admin-choice flex cursor-pointer items-center justify-center rounded-[var(--admin-radius)] border px-2 py-1.5 text-[12px] font-medium ${
                durationKind === value
                  ? 'admin-choice--selected'
                  : 'border-[var(--admin-border)] bg-[var(--admin-hover)] text-[var(--admin-fg)]'
              }`}
            >
              <input
                type="radio"
                name="escuela-duration"
                value={value}
                checked={durationKind === value}
                onChange={() => setDurationKind(value)}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] text-[var(--admin-muted)]">
          Formación propone 3 meses, pero podés fijar la fecha exacta de fin: 12 semanas y 3 meses
          calendario no son lo mismo.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="escuela-access-starts" className={adminFormLabelClass}>
            Habilitar acceso
          </label>
          <input
            id="escuela-access-starts"
            type="date"
            value={accessStartsAt}
            onChange={(e) => setAccessStartsAt(e.target.value)}
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor="escuela-starts" className={adminFormLabelClass}>
            Inicio de formación
          </label>
          <input
            id="escuela-starts"
            type="date"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor="escuela-expires" className={adminFormLabelClass}>
            Fin de formación
          </label>
          <input
            id="escuela-expires"
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor="escuela-assessment-opens" className={adminFormLabelClass}>
            Apertura evaluación inicial
          </label>
          <input
            id="escuela-assessment-opens"
            type="date"
            value={assessmentOpensAt}
            onChange={(e) => setAssessmentOpensAt(e.target.value)}
            className={fieldClass}
          />
        </div>
      </div>
      <p className="text-[11px] text-[var(--admin-muted)]">
        El acceso puede habilitarse antes del inicio de formación. Si la evaluación queda vacía, abre
        junto con el acceso. El fin, si queda vacío, se calcula desde el inicio de formación.
      </p>

      <div>
        <label htmlFor="escuela-source" className={adminFormLabelClass}>
          Origen
        </label>
        <select
          id="escuela-source"
          value={source}
          onChange={(e) => setSource(e.target.value as 'manual' | 'acuerdo_historico')}
          className={selectClass}
        >
          <option value="manual">Asignación manual</option>
          <option value="acuerdo_historico">Acuerdo histórico</option>
        </select>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <AdminButton type="button" variant="primary" loading={submitting} onClick={() => postAction('grant')}>
          Otorgar acceso
        </AdminButton>
        <AdminButton type="button" loading={submitting} onClick={() => postAction('extend')}>
          Extender
        </AdminButton>
        <AdminButton type="button" loading={submitting} onClick={() => postAction('renew')}>
          Renovar
        </AdminButton>
        <AdminButton type="button" variant="destructive" loading={submitting} onClick={revoke}>
          Revocar
        </AdminButton>
      </div>

      <div className="border-t border-[var(--admin-border)] pt-5">
        <h3 className="text-[15px] font-semibold text-[var(--admin-fg)]">Asignación masiva</h3>
        <p className="mt-1 text-[12px] text-[var(--admin-muted)]">
          Pegá un listado de emails. Primero ves la vista previa. Los accesos vigentes no se tocan.
          Si un email no tiene cuenta, queda una invitación pendiente, sin crear usuario ni compra.
        </p>
        <label htmlFor="escuela-bulk-emails" className={`${adminFormLabelClass} mt-3`}>
          Listado de emails
        </label>
        <textarea
          id="escuela-bulk-emails"
          rows={6}
          value={bulkEmails}
          onChange={(e) => {
            setBulkEmails(e.target.value);
            setBulkPreview(null);
            setBulkResults(null);
          }}
          placeholder={'ana@correo.com\nluis@correo.com'}
          className="w-full rounded-[var(--admin-radius)] border border-[var(--admin-input-border)] bg-white px-2.5 py-2 text-[13px] text-gray-900 placeholder:text-gray-500 outline-none"
        />
        <p className="mt-1.5 text-[11px] text-[var(--admin-muted)]">
          Usa la duración, las fechas y el origen elegidos arriba. Formación dura 3 meses desde el
          inicio de formación, aunque el acceso se habilite antes.
        </p>
        <label className="mt-3 flex items-start gap-2 text-[12px] text-[var(--admin-fg)]">
          <input
            type="checkbox"
            checked={bulkSendMail}
            onChange={(e) => setBulkSendMail(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border border-gray-400 bg-white text-gray-900"
          />
          <span>
            Enviar las invitaciones y bienvenidas correspondientes. Si no lo marcás, se asigna el
            acceso y no se manda ningún mail.
          </span>
        </label>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <AdminButton
            type="button"
            loading={bulkLoading}
            onClick={async () => {
              setBulkLoading(true);
              setBulkResults(null);
              try {
                const response = await fetch('/api/admin/grant-escuela-access', {
                  method: 'POST',
                  credentials: 'include',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    action: 'bulk-preview',
                    emails: bulkEmails,
                    durationKind,
                    startsAt: startsAt || undefined,
                    expiresAt: expiresAt || undefined,
                    accessStartsAt: accessStartsAt || undefined,
                    assessmentOpensAt: assessmentOpensAt || undefined,
                    source,
                  }),
                });
                const data = await response.json().catch(() => null);
                if (!response.ok) {
                  toast.error(data?.error || 'No se pudo armar la vista previa');
                  return;
                }
                setBulkPreview(data);
              } catch {
                toast.error('Error al previsualizar el listado');
              } finally {
                setBulkLoading(false);
              }
            }}
          >
            Vista previa
          </AdminButton>
          <AdminButton
            type="button"
            variant="primary"
            loading={bulkLoading}
            onClick={async () => {
              if (!bulkPreview) {
                toast.error('Primero generá la vista previa');
                return;
              }
              if (
                !window.confirm(
                  bulkSendMail
                    ? '¿Confirmás la asignación de Escuela y el envío de invitaciones o bienvenidas?'
                    : '¿Confirmás la asignación de Escuela a este listado, sin enviar mails?'
                )
              ) {
                return;
              }
              setBulkLoading(true);
              try {
                const response = await fetch('/api/admin/grant-escuela-access', {
                  method: 'POST',
                  credentials: 'include',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    action: 'bulk-apply',
                    emails: bulkEmails,
                    durationKind,
                    startsAt: startsAt || undefined,
                    expiresAt: expiresAt || undefined,
                    accessStartsAt: accessStartsAt || undefined,
                    assessmentOpensAt: assessmentOpensAt || undefined,
                    source,
                    sendMail: bulkSendMail,
                  }),
                });
                const data = await response.json().catch(() => null);
                if (!response.ok) {
                  toast.error(data?.error || 'No se pudo asignar el listado');
                  return;
                }
                setBulkResults(data.results || []);
                toast.success(
                  `Listo: ${data.summary?.granted || 0} accesos, ${data.summary?.invites || 0} invitaciones pendientes.`
                );
              } catch {
                toast.error('Error al asignar el listado');
              } finally {
                setBulkLoading(false);
              }
            }}
          >
            Confirmar asignación
          </AdminButton>
        </div>
        {bulkPreview ? (
          <div className="mt-4 space-y-2">
            <p className="text-[12px] text-[var(--admin-muted)]">
              {bulkPreview.summary.ready} para otorgar · {bulkPreview.summary.alreadyHasAccess} ya
              vigentes · {bulkPreview.summary.missingAccount} sin cuenta ·{' '}
              {bulkPreview.summary.pendingInvite} invitaciones previas · {bulkPreview.summary.invalid}{' '}
              inválidos
              {bulkPreview.window?.accessStartsAt
                ? ` · acceso ${new Date(bulkPreview.window.accessStartsAt).toLocaleDateString('es-AR')}`
                : ''}
              {bulkPreview.window?.startsAt
                ? ` · formación ${new Date(bulkPreview.window.startsAt).toLocaleDateString('es-AR')}`
                : ''}
              {bulkPreview.window?.assessmentOpensAt
                ? ` · evaluación ${new Date(bulkPreview.window.assessmentOpensAt).toLocaleDateString('es-AR')}`
                : ''}
              {bulkPreview.window?.expiresAt
                ? ` · vence ${new Date(bulkPreview.window.expiresAt).toLocaleDateString('es-AR')}`
                : ' · sin vencimiento'}
            </p>
            <ul className="max-h-64 space-y-1 overflow-auto text-[12px] text-[var(--admin-fg)]">
              {bulkPreview.rows.map((row) => (
                <li key={`${row.email}-${row.status}`} className="rounded border border-[var(--admin-border)] px-2 py-1.5">
                  <span className="font-medium">{row.email}</span>
                  {row.name ? ` · ${row.name}` : ''}
                  <span className="block text-[var(--admin-muted)]">{row.message}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {bulkResults ? (
          <ul className="mt-4 max-h-64 space-y-1 overflow-auto text-[12px] text-[var(--admin-fg)]">
            {bulkResults.map((row) => (
              <li key={`${row.email}-${row.status}`} className="rounded border border-[var(--admin-border)] px-2 py-1.5">
                <span className="font-medium">{row.email}</span>
                <span className="block text-[var(--admin-muted)]">{row.message}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
