'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

type Notice = {
  href: string;
  title: string;
  detail: string;
  moment: string;
  sequence: number;
};

export default function AssessmentNotice({ slug, notice }: { slug: string; notice: Notice | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(Boolean(notice));
  useEffect(() => {
    if (notice) setOpen(true);
  }, [notice]);
  if (!open || !notice) return null;

  async function dismiss() {
    await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/aviso`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ moment: notice.moment, sequence: notice.sequence }),
    });
    setOpen(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-3xl bg-white p-5 text-gray-900 shadow-xl">
        <h2 className="text-xl font-semibold">{notice.title}</h2>
        <p className="mt-3 text-sm leading-relaxed text-gray-800">{notice.detail}</p>
        <div className="mt-5 flex flex-col gap-2">
          <button type="button" className="rounded-full bg-gray-900 px-4 py-3 text-sm text-white" onClick={async () => { await dismiss(); router.push(notice.href); }}>Hacerla ahora</button>
          <button type="button" className="rounded-full border border-gray-900 px-4 py-3 text-sm text-gray-900" onClick={dismiss}>Más tarde</button>
        </div>
      </div>
    </div>
  );
}
