import { useEffect, useState } from 'react';
import { Download, History, Plus, RefreshCw, RotateCcw, Trash2, Upload } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';

interface RoleProps {
  role: 'SUPER_ADMIN' | 'COMPANY_OWNER' | 'EMPLOYEE';
  notify: (msg: string, tone?: 'ok' | 'err') => void;
}

export function MediaBulkModule({ role, notify }: RoleProps) {
  const [assets, setAssets] = useState<Array<{ id: number; url: string; originalName: string; skuHint: string; sizeBytes: number }>>([]);
  const [jobs, setJobs] = useState<Array<{ id: number; filename: string; totalRows: number; importedRows: number; failedRows: number; status: string; createdAt: string }>>([]);
  const [preview, setPreview] = useState<{
    filename: string;
    totalRows: number;
    validCount: number;
    invalidCount: number;
    rows: Array<{ row: number; sku: string; nameEn: string; categorySlug: string; valid: boolean; errors: string[]; raw: Record<string, unknown> }>;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [mRes, hRes] = await Promise.all([
      authFetch('/api/admin/media'),
      authFetch('/api/admin/bulk/history'),
    ]);
    if (mRes.ok) setAssets((await mRes.json()).assets ?? []);
    if (hRes.ok) setJobs((await hRes.json()).jobs ?? []);
  };

  useEffect(() => { load(); }, []);

  const uploadImages = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append('files', f));
      const res = await authFetch('/api/admin/media/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      notify(`Uploaded ${data.assets.length} image(s).`);
      load();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Upload failed', 'err');
    } finally {
      setBusy(false);
    }
  };

  const uploadZip = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('zip', file);
      const res = await authFetch('/api/admin/media/upload-zip', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      notify(`Extracted ${data.assets.length} images (${data.matchedSkus.length} matched SKUs).`);
      load();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'ZIP import failed', 'err');
    } finally {
      setBusy(false);
    }
  };

  const previewSheet = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await authFetch('/api/admin/bulk/preview', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPreview(data);
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to parse file', 'err');
    } finally {
      setBusy(false);
    }
  };

  const commitImport = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      const validRows = preview.rows.filter((r) => r.valid);
      const res = await authFetch('/api/admin/bulk/commit', {
        method: 'POST',
        body: JSON.stringify({ filename: preview.filename, rows: validRows }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      notify(`Imported ${data.job.importedRows} product(s).`);
      setPreview(null);
      load();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Commit failed', 'err');
    } finally {
      setBusy(false);
    }
  };

  const downloadTemplate = async () => {
    const res = await authFetch('/api/admin/bulk/template');
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'snehra-product-import-template.xlsx';
    a.click();
    URL.revokeObjectURL(url);
  };

  const rollbackJob = async (id: number) => {
    const res = await authFetch(`/api/admin/bulk/${id}/rollback`, { method: 'POST' });
    if (res.ok) {
      notify('Import batch rolled back (products archived).');
      load();
    } else {
      notify('Rollback failed.', 'err');
    }
  };

  return (
    <div className="space-y-8">
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Bulk Product Import (Excel / CSV)</h2>
            <p className="text-xs text-slate-500 mt-0.5">Download the template, validate SKU duplicates, preview errors, then confirm import.</p>
          </div>
          <button
            type="button"
            onClick={downloadTemplate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download Template (.xlsx)
          </button>
        </div>

        <label className="flex flex-col items-center justify-center border border-dashed border-slate-300 rounded-xl py-8 px-4 cursor-pointer hover:border-amber-600 transition-colors">
          <Upload className="w-5 h-5 text-slate-400 mb-2" />
          <span className="text-sm font-medium text-slate-700">{busy ? 'Processing...' : 'Select .xlsx or .csv file to preview'}</span>
          <input type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={(e) => previewSheet(e.target.files?.[0])} />
        </label>

        {preview && (
          <div className="mt-6 border-t border-slate-200 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <p className="text-sm text-slate-700">
                <strong>{preview.filename}</strong> · {preview.validCount} valid · {preview.invalidCount} with errors
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setPreview(null)} className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg cursor-pointer">Cancel</button>
                <button
                  type="button"
                  disabled={preview.validCount === 0 || busy}
                  onClick={commitImport}
                  className="px-4 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg disabled:opacity-50 cursor-pointer"
                >
                  Confirm Import ({preview.validCount})
                </button>
              </div>
            </div>
            <div className="overflow-x-auto max-h-72 border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="p-2.5">Row</th>
                    <th className="p-2.5">SKU</th>
                    <th className="p-2.5">Name</th>
                    <th className="p-2.5">Category</th>
                    <th className="p-2.5">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {preview.rows.map((r) => (
                    <tr key={r.row}>
                      <td className="p-2.5 font-mono">{r.row}</td>
                      <td className="p-2.5 font-mono">{r.sku}</td>
                      <td className="p-2.5">{r.nameEn}</td>
                      <td className="p-2.5">{r.categorySlug}</td>
                      <td className="p-2.5">
                        {r.valid ? <span className="text-emerald-700">Ready</span> : <span className="text-red-700">{r.errors.join('; ')}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {jobs.length > 0 && (
          <div className="mt-6 border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Import History</h3>
            <table className="w-full text-xs text-left">
              <thead className="text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2 pr-3">File</th>
                  <th className="py-2 pr-3 text-right">Imported</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobs.map((j) => (
                  <tr key={j.id}>
                    <td className="py-2 pr-3">{j.filename}</td>
                    <td className="py-2 pr-3 text-right font-mono tabular-nums">{j.importedRows} / {j.totalRows}</td>
                    <td className="py-2 pr-3">{j.status}</td>
                    <td className="py-2">
                      {j.status === 'COMPLETED' && role !== 'EMPLOYEE' && (
                        <button type="button" onClick={() => rollbackJob(j.id)} className="inline-flex items-center gap-1 text-red-700 hover:underline cursor-pointer">
                          <RotateCcw className="w-3 h-3" /> Rollback
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Image Library & ZIP SKU Match</h2>
            <p className="text-xs text-slate-500">Upload multiple JPG/PNG/WebP images or a ZIP archive named by SKU (max 40 files).</p>
          </div>
          <div className="flex gap-2">
            <label className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg cursor-pointer">
              Upload Images
              <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => uploadImages(e.target.files)} />
            </label>
            <label className="px-4 py-2 text-xs font-medium border border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50">
              Import ZIP
              <input type="file" accept=".zip" className="sr-only" onChange={(e) => uploadZip(e.target.files?.[0])} />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4">
          {assets.map((a) => (
            <div key={a.id} className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
              <img src={a.url} alt={a.originalName} className="w-full aspect-square object-cover" />
              <div className="p-2 text-[11px] truncate text-slate-700 font-mono">{a.skuHint || a.originalName}</div>
            </div>
          ))}
          {assets.length === 0 && <p className="col-span-full text-xs text-slate-500 py-6">No uploaded media yet.</p>}
        </div>
      </section>
    </div>
  );
}

export function PricingModule({ role, notify }: RoleProps) {
  const [rules, setRules] = useState<Array<{ purity: string; defaultMakingChargePerGramInr: string; defaultGstPercent: string; formulaNote: string }>>([]);
  const [rates, setRates] = useState<Array<{ id: number; metal: string; ratePerGramInr: string; sourceName: string; sourceType?: string; publishedAtIst: string; isActive: boolean }>>([]);
  const [metal, setMetal] = useState<'GOLD_24K' | 'GOLD_22K' | 'GOLD_18K' | 'SILVER_999'>('GOLD_22K');
  const [rateVal, setRateVal] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [publishedAtIst, setPublishedAtIst] = useState('');
  const [note, setNote] = useState('');
  const [syncing, setSyncing] = useState(false);

  const load = async () => {
    const res = await authFetch('/api/admin/pricing');
    if (res.ok) {
      const data = await res.json();
      setRules(data.rules ?? []);
      setRates(data.rates ?? []);
    }
  };

  useEffect(() => { load(); }, []);

  const syncFromApi = async () => {
    setSyncing(true);
    try {
      const res = await authFetch('/api/admin/pricing/sync-rates', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sync failed.');
      notify(`Synced ${data.synced} rate(s) from ${data.sourceName}.`);
      load();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Unable to sync bullion API.', 'err');
    } finally {
      setSyncing(false);
    }
  };

  const submitRate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/pricing/metal-rates', {
      method: 'POST',
      body: JSON.stringify({ metal, ratePerGramInr: Number(rateVal), sourceName, publishedAtIst, validHours: 24, note }),
    });
    const data = await res.json();
    if (res.ok) {
      notify('Verified reference rate recorded with audit trail.');
      setRateVal('');
      setNote('');
      load();
    } else {
      notify(data.error || 'Could not save rate.', 'err');
    }
  };

  const saveRule = async (r: { purity: string; defaultMakingChargePerGramInr: string; defaultGstPercent: string; formulaNote: string }) => {
    const res = await authFetch(`/api/admin/pricing/rules/${r.purity}`, {
      method: 'PUT',
      body: JSON.stringify(r),
    });
    if (res.ok) notify(`Saved ${r.purity} pricing rule.`);
    else notify('Only Primary Owner can change pricing rules.', 'err');
  };

  return (
    <div className="space-y-8">
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Verified Reference Rate Entry & API Sync</h2>
            <p className="text-xs text-slate-500 mt-0.5">Record verified benchmark bullion rates with exact source name and IST publication timestamp, or sync from the configured HTTPS bullion feed.</p>
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={syncFromApi}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync from Bullion API'}
          </button>
        </div>
        <form onSubmit={submitRate} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <select value={metal} onChange={(e) => setMetal(e.target.value as typeof metal)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg">
            <option value="GOLD_24K">Gold 24K (per g)</option>
            <option value="GOLD_22K">Gold 22K (per g)</option>
            <option value="GOLD_18K">Gold 18K (per g)</option>
            <option value="SILVER_999">Silver 999 (per g)</option>
          </select>
          <input required type="number" step="0.01" placeholder="Rate per gram (INR)" value={rateVal} onChange={(e) => setRateVal(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required type="text" placeholder="Verified source (e.g. IBJA / Bullion Assoc.)" value={sourceName} onChange={(e) => setSourceName(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required type="text" placeholder="Published timestamp in IST" value={publishedAtIst} onChange={(e) => setPublishedAtIst(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input type="text" placeholder="Audit note (optional)" value={note} onChange={(e) => setNote(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <button type="submit" className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg cursor-pointer">Save Verified Rate</button>
        </form>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-3">Metal</th>
                <th className="py-2 pr-3 text-right">Rate / g</th>
                <th className="py-2 pr-3">Source</th>
                <th className="py-2 pr-3">Feed</th>
                <th className="py-2 pr-3">Published (IST)</th>
                <th className="py-2">Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rates.map((r) => (
                <tr key={r.id}>
                  <td className="py-2 pr-3 font-mono">{r.metal}</td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums">₹{r.ratePerGramInr}</td>
                  <td className="py-2 pr-3">{r.sourceName}</td>
                  <td className="py-2 pr-3 text-slate-600">{r.sourceType === 'API' ? 'API Feed' : 'Manual Verified'}</td>
                  <td className="py-2 pr-3">{r.publishedAtIst}</td>
                  <td className="py-2">{r.isActive ? 'Yes' : 'Expired/Replaced'}</td>
                </tr>
              ))}
              {rates.length === 0 && <tr><td colSpan={6} className="py-4 text-slate-500">No rates recorded yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {role === 'SUPER_ADMIN' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Purity Pricing Rules</h2>
          <div className="space-y-3">
            {rules.map((r, i) => (
              <div key={r.purity} className="grid grid-cols-1 md:grid-cols-5 gap-3 items-center border-b border-slate-100 pb-3">
                <span className="font-mono text-sm font-semibold">{r.purity}</span>
                <input
                  type="number"
                  step="0.01"
                  value={r.defaultMakingChargePerGramInr}
                  onChange={(e) => setRules((prev) => prev.map((x, idx) => (idx === i ? { ...x, defaultMakingChargePerGramInr: e.target.value } : x)))}
                  aria-label="Making charge per gram"
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  step="0.01"
                  value={r.defaultGstPercent}
                  onChange={(e) => setRules((prev) => prev.map((x, idx) => (idx === i ? { ...x, defaultGstPercent: e.target.value } : x)))}
                  aria-label="GST percent"
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  value={r.formulaNote}
                  onChange={(e) => setRules((prev) => prev.map((x, idx) => (idx === i ? { ...x, formulaNote: e.target.value } : x)))}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
                <button type="button" onClick={() => saveRule(r)} className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg cursor-pointer">Save</button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function CmsLegalModule({ notify }: RoleProps) {
  const [items, setItems] = useState<Array<{ key: string; valueEn: string; valueMr: string; version: number }>>([]);
  const [legal, setLegal] = useState<Array<{ slug: string; titleEn: string; titleMr: string; bodyEn: string; bodyMr: string; requiresReview: boolean }>>([]);
  const [activeTab, setActiveTab] = useState<'content' | 'legal'>('content');
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<Array<{ id: number; version: number; valueEn: string; valueMr: string; createdAt: string }>>([]);
  const [revLoading, setRevLoading] = useState(false);

  const load = async () => {
    const [cRes, lRes] = await Promise.all([authFetch('/api/admin/content'), authFetch('/api/admin/legal')]);
    if (cRes.ok) setItems((await cRes.json()).items ?? []);
    if (lRes.ok) setLegal((await lRes.json()).pages ?? []);
  };

  useEffect(() => { load(); }, []);

  const toggleRevisions = async (key: string) => {
    if (openKey === key) {
      setOpenKey(null);
      return;
    }
    setOpenKey(key);
    setRevLoading(true);
    try {
      const res = await authFetch(`/api/admin/content/${encodeURIComponent(key)}/revisions`);
      if (res.ok) setRevisions((await res.json()).revisions ?? []);
      else setRevisions([]);
    } finally {
      setRevLoading(false);
    }
  };

  const restoreRevision = async (key: string, rev: { version: number; valueEn: string; valueMr: string }) => {
    const res = await authFetch(`/api/admin/content/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: JSON.stringify({ valueEn: rev.valueEn, valueMr: rev.valueMr, status: 'PUBLISHED' }),
    });
    if (res.ok) {
      notify(`Restored "${key}" from v${rev.version}.`);
      setOpenKey(null);
      load();
    } else {
      notify('Could not restore version.', 'err');
    }
  };

  const saveContent = async (item: { key: string; valueEn: string; valueMr: string }) => {
    const res = await authFetch(`/api/admin/content/${encodeURIComponent(item.key)}`, {
      method: 'PUT',
      body: JSON.stringify({ valueEn: item.valueEn, valueMr: item.valueMr, status: 'PUBLISHED' }),
    });
    if (res.ok) { notify(`Published "${item.key}".`); load(); }
    else notify('Failed to save content.', 'err');
  };

  const saveLegal = async (page: { slug: string; titleEn: string; titleMr: string; bodyEn: string; bodyMr: string; requiresReview: boolean }) => {
    const res = await authFetch(`/api/admin/legal/${encodeURIComponent(page.slug)}`, {
      method: 'PUT',
      body: JSON.stringify(page),
    });
    if (res.ok) { notify(`Updated ${page.titleEn}.`); load(); }
    else notify('Failed to save legal page.', 'err');
  };

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        <button type="button" onClick={() => setActiveTab('content')} className={`px-4 py-2 text-xs font-medium rounded-lg cursor-pointer ${activeTab === 'content' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>Homepage & Studio Copy</button>
        <button type="button" onClick={() => setActiveTab('legal')} className={`px-4 py-2 text-xs font-medium rounded-lg cursor-pointer ${activeTab === 'legal' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>Legal Policy Drafts</button>
      </div>

      {activeTab === 'content' ? (
        <div className="space-y-4">
          {items.map((item, idx) => (
            <div key={item.key} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <span className="font-mono text-xs font-medium text-slate-700">{item.key} · v{item.version}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleRevisions(item.key)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5" />
                    {openKey === item.key ? 'Hide History' : 'History'}
                  </button>
                  <button type="button" onClick={() => saveContent(item)} className="px-3.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg cursor-pointer">Save & Publish</button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <textarea rows={2} value={item.valueEn} onChange={(e) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, valueEn: e.target.value } : x)))} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" placeholder="English" />
                <textarea rows={2} value={item.valueMr} onChange={(e) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, valueMr: e.target.value } : x)))} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" placeholder="Marathi" />
              </div>
              {openKey === item.key && (
                <div className="mt-3 border-t border-slate-200 pt-3 space-y-2">
                  <p className="text-[11px] font-semibold text-slate-600">Revision History</p>
                  {revLoading ? (
                    <p className="text-xs text-slate-500">Loading revisions...</p>
                  ) : revisions.length === 0 ? (
                    <p className="text-xs text-slate-500">No saved revisions yet for this key. Revisions are logged on every publish.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                      {revisions.map((rev) => (
                        <div key={rev.id} className="py-2.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs">
                          <div className="space-y-1 flex-1 min-w-0">
                            <p className="font-mono text-[11px] text-slate-500">
                              v{rev.version} · {new Date(rev.createdAt).toLocaleString()}
                            </p>
                            <p className="text-slate-800 whitespace-pre-wrap"><span className="font-semibold text-slate-500">EN:</span> {rev.valueEn || '—'}</p>
                            <p className="text-slate-700 whitespace-pre-wrap"><span className="font-semibold text-slate-500">MR:</span> {rev.valueMr || '—'}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => restoreRevision(item.key, rev)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] border border-slate-300 rounded hover:bg-slate-50 shrink-0 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" /> Restore v{rev.version}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {legal.map((page, idx) => (
            <div key={page.slug} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{page.titleEn}</h3>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-amber-800 mt-1 cursor-pointer">
                    <input type="checkbox" checked={page.requiresReview} onChange={(e) => setLegal((p) => p.map((x, i) => (i === idx ? { ...x, requiresReview: e.target.checked } : x)))} />
                    Flag as requiring lawyer/CA review
                  </label>
                </div>
                <button type="button" onClick={() => saveLegal(page)} className="px-3.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg cursor-pointer">Save Policy</button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="block text-[11px] text-slate-500">
                  English Policy Body
                  <textarea rows={5} value={page.bodyEn} onChange={(e) => setLegal((p) => p.map((x, i) => (i === idx ? { ...x, bodyEn: e.target.value } : x)))} className="mt-1 w-full px-3 py-2 text-xs text-slate-900 border border-slate-300 rounded-lg" />
                </label>
                <label className="block text-[11px] text-slate-500">
                  Marathi Policy Body
                  <textarea rows={5} value={page.bodyMr} onChange={(e) => setLegal((p) => p.map((x, i) => (i === idx ? { ...x, bodyMr: e.target.value } : x)))} className="mt-1 w-full px-3 py-2 text-xs text-slate-900 border border-slate-300 rounded-lg" placeholder="मराठी मसुदा" />
                </label>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface AdminCategory {
  id: number;
  slug: string;
  nameEn: string;
  nameMr: string;
  descriptionEn: string;
  descriptionMr: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

interface AdminBranch {
  id: number;
  name: string;
  city: string;
  state: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  hours: string;
  isActive: boolean;
  isPrimary?: boolean;
}

interface AdminOffer {
  id: number;
  titleEn: string;
  titleMr: string;
  descriptionEn: string;
  descriptionMr: string;
  discountLabel: string;
  code: string;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
}

export function CatalogMetaModule({ notify }: RoleProps) {
  const [subTab, setSubTab] = useState<'categories' | 'branches' | 'offers'>('categories');
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [branches, setBranches] = useState<AdminBranch[]>([]);
  const [offers, setOffers] = useState<AdminOffer[]>([]);

  const [newCat, setNewCat] = useState({ nameEn: '', nameMr: '', descriptionEn: '', sortOrder: 10 });
  const [newOffer, setNewOffer] = useState({
    titleEn: '',
    titleMr: '',
    descriptionEn: '',
    discountLabel: '',
    code: '',
    validFrom: '',
    validUntil: '',
  });

  const load = async () => {
    const [cRes, bRes, oRes] = await Promise.all([
      authFetch('/api/admin/categories'),
      authFetch('/api/admin/branches'),
      authFetch('/api/admin/offers'),
    ]);
    if (cRes.ok) setCategories((await cRes.json()).categories ?? []);
    if (bRes.ok) setBranches((await bRes.json()).branches ?? []);
    if (oRes.ok) setOffers((await oRes.json()).offers ?? []);
  };

  useEffect(() => { load(); }, []);

  const createCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(newCat),
    });
    const data = await res.json();
    if (res.ok) {
      notify(`Created category "${data.category.nameEn}".`);
      setNewCat({ nameEn: '', nameMr: '', descriptionEn: '', sortOrder: 10 });
      load();
    } else {
      notify(data.error || 'Could not create category.', 'err');
    }
  };

  const saveCategory = async (cat: AdminCategory) => {
    const res = await authFetch(`/api/admin/categories/${cat.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        nameEn: cat.nameEn,
        nameMr: cat.nameMr,
        descriptionEn: cat.descriptionEn,
        descriptionMr: cat.descriptionMr,
        imageUrl: cat.imageUrl,
        sortOrder: cat.sortOrder,
        isActive: cat.isActive,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      notify(`Updated category "${cat.nameEn}".`);
      load();
    } else {
      notify(data.error || 'Failed to update category.', 'err');
    }
  };

  const saveBranch = async (branch: AdminBranch) => {
    const res = await authFetch(`/api/admin/branches/${branch.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: branch.name,
        city: branch.city,
        state: branch.state,
        address: branch.address,
        phone: branch.phone,
        whatsapp: branch.whatsapp,
        email: branch.email,
        hours: branch.hours,
        isActive: branch.isActive,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      notify(`Saved studio "${branch.name}".`);
      load();
    } else {
      notify(data.error || 'Failed to save branch.', 'err');
    }
  };

  const createOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/offers', {
      method: 'POST',
      body: JSON.stringify({ ...newOffer, isActive: true }),
    });
    const data = await res.json();
    if (res.ok) {
      notify(`Created offer "${data.offer.titleEn}".`);
      setNewOffer({ titleEn: '', titleMr: '', descriptionEn: '', discountLabel: '', code: '', validFrom: '', validUntil: '' });
      load();
    } else {
      notify(data.error || 'Failed to create offer.', 'err');
    }
  };

  const toggleOffer = async (offer: AdminOffer) => {
    const res = await authFetch(`/api/admin/offers/${offer.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !offer.isActive }),
    });
    if (res.ok) {
      notify(offer.isActive ? 'Offer paused.' : 'Offer activated.');
      load();
    } else {
      notify('Could not update offer.', 'err');
    }
  };

  const deleteOffer = async (id: number) => {
    const res = await authFetch(`/api/admin/offers/${id}`, { method: 'DELETE' });
    if (res.ok) {
      notify('Offer deleted.');
      load();
    } else {
      notify('Could not delete offer.', 'err');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setSubTab('categories')} className={`px-4 py-2 text-xs font-medium rounded-lg cursor-pointer ${subTab === 'categories' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
          Categories ({categories.length})
        </button>
        <button type="button" onClick={() => setSubTab('branches')} className={`px-4 py-2 text-xs font-medium rounded-lg cursor-pointer ${subTab === 'branches' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
          Studios & Branches ({branches.length})
        </button>
        <button type="button" onClick={() => setSubTab('offers')} className={`px-4 py-2 text-xs font-medium rounded-lg cursor-pointer ${subTab === 'offers' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
          Offers & Invitations ({offers.length})
        </button>
      </div>

      {subTab === 'categories' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Add Category</h2>
            <form onSubmit={createCategory} className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
              <input required placeholder="English Name *" value={newCat.nameEn} onChange={(e) => setNewCat({ ...newCat, nameEn: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg" />
              <input placeholder="Marathi Name" value={newCat.nameMr} onChange={(e) => setNewCat({ ...newCat, nameMr: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg" />
              <input placeholder="Short description (EN)" value={newCat.descriptionEn} onChange={(e) => setNewCat({ ...newCat, descriptionEn: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg" />
              <input type="number" placeholder="Order" value={newCat.sortOrder} onChange={(e) => setNewCat({ ...newCat, sortOrder: Number(e.target.value) || 0 })} className="px-3 py-2 border border-slate-300 rounded-lg" />
              <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-4 py-2 font-medium bg-slate-900 text-white rounded-lg cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </form>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Manage Categories</h2>
            {categories.map((cat, idx) => (
              <div key={cat.id} className="border-b border-slate-100 pb-4 last:border-b-0 space-y-3 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
                  <input value={cat.nameEn} onChange={(e) => setCategories((p) => p.map((x, i) => (i === idx ? { ...x, nameEn: e.target.value } : x)))} className="px-3 py-2 border border-slate-300 rounded-lg" aria-label="Category English name" />
                  <input value={cat.nameMr} onChange={(e) => setCategories((p) => p.map((x, i) => (i === idx ? { ...x, nameMr: e.target.value } : x)))} className="px-3 py-2 border border-slate-300 rounded-lg" placeholder="Marathi name" />
                  <input value={cat.descriptionEn} onChange={(e) => setCategories((p) => p.map((x, i) => (i === idx ? { ...x, descriptionEn: e.target.value } : x)))} className="px-3 py-2 border border-slate-300 rounded-lg" placeholder="Description" />
                  <div className="flex items-center gap-3">
                    <input type="number" value={cat.sortOrder} onChange={(e) => setCategories((p) => p.map((x, i) => (i === idx ? { ...x, sortOrder: Number(e.target.value) || 0 } : x)))} className="w-16 px-2 py-2 border border-slate-300 rounded-lg text-center tabular-nums" aria-label="Sort order" />
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={cat.isActive} onChange={(e) => setCategories((p) => p.map((x, i) => (i === idx ? { ...x, isActive: e.target.checked } : x)))} />
                      Active
                    </label>
                  </div>
                  <button type="button" onClick={() => saveCategory(cat)} className="px-3.5 py-2 font-medium bg-slate-900 text-white rounded-lg cursor-pointer">Save</button>
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      {subTab === 'branches' && (
        <div className="space-y-4">
          {branches.map((branch, idx) => (
            <section key={branch.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">{branch.name}</h2>
                  <p className="text-slate-500">{branch.isPrimary ? 'Primary Pune Studio' : 'Studio Location'}</p>
                </div>
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={branch.isActive} onChange={(e) => setBranches((p) => p.map((x, i) => (i === idx ? { ...x, isActive: e.target.checked } : x)))} />
                    Visible publicly
                  </label>
                  <button type="button" onClick={() => saveBranch(branch)} className="px-4 py-2 font-medium bg-slate-900 text-white rounded-lg cursor-pointer">Save Studio</button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <label>Name<input value={branch.name} onChange={(e) => setBranches((p) => p.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
                <label>City<input value={branch.city} onChange={(e) => setBranches((p) => p.map((x, i) => (i === idx ? { ...x, city: e.target.value } : x)))} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
                <label>State<input value={branch.state} onChange={(e) => setBranches((p) => p.map((x, i) => (i === idx ? { ...x, state: e.target.value } : x)))} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
                <label className="md:col-span-2">Verified Street Address<input value={branch.address} onChange={(e) => setBranches((p) => p.map((x, i) => (i === idx ? { ...x, address: e.target.value } : x)))} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
                <label>Hours<input value={branch.hours} onChange={(e) => setBranches((p) => p.map((x, i) => (i === idx ? { ...x, hours: e.target.value } : x)))} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" placeholder="e.g. Tue–Sun 11:00–20:00" /></label>
                <label>Phone<input value={branch.phone} onChange={(e) => setBranches((p) => p.map((x, i) => (i === idx ? { ...x, phone: e.target.value } : x)))} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
                <label>WhatsApp (E.164 digits)<input value={branch.whatsapp} onChange={(e) => setBranches((p) => p.map((x, i) => (i === idx ? { ...x, whatsapp: e.target.value } : x)))} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" placeholder="91XXXXXXXXXX" /></label>
                <label>Email<input type="email" value={branch.email} onChange={(e) => setBranches((p) => p.map((x, i) => (i === idx ? { ...x, email: e.target.value } : x)))} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" /></label>
              </div>
            </section>
          ))}
        </div>
      )}

      {subTab === 'offers' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Create Verified Offer or Private Invitation</h2>
            <form onSubmit={createOffer} className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <input required placeholder="Title (English) *" value={newOffer.titleEn} onChange={(e) => setNewOffer({ ...newOffer, titleEn: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg" />
              <input placeholder="Title (Marathi)" value={newOffer.titleMr} onChange={(e) => setNewOffer({ ...newOffer, titleMr: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg" />
              <input placeholder="Label (e.g. Private Preview)" value={newOffer.discountLabel} onChange={(e) => setNewOffer({ ...newOffer, discountLabel: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg" />
              <input placeholder="Invitation Code (optional)" value={newOffer.code} onChange={(e) => setNewOffer({ ...newOffer, code: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              <input type="date" aria-label="Valid from" value={newOffer.validFrom} onChange={(e) => setNewOffer({ ...newOffer, validFrom: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg" />
              <input type="date" aria-label="Valid until" value={newOffer.validUntil} onChange={(e) => setNewOffer({ ...newOffer, validUntil: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg" />
              <input placeholder="Description (EN)" value={newOffer.descriptionEn} onChange={(e) => setNewOffer({ ...newOffer, descriptionEn: e.target.value })} className="md:col-span-2 px-3 py-2 border border-slate-300 rounded-lg" />
              <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-4 py-2 font-medium bg-slate-900 text-white rounded-lg cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Create Offer
              </button>
            </form>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Active & Paused Offers</h2>
            {offers.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No offers created yet. Public /offers page will show no unverified promotions.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {offers.map((o) => (
                  <div key={o.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-slate-900">{o.titleEn} {o.discountLabel && <span className="text-slate-500 font-normal">· {o.discountLabel}</span>}</p>
                      <p className="text-slate-500">{o.code ? `Code: ${o.code}` : 'No code'} {o.validUntil ? `· Until ${o.validUntil}` : ''} · {o.isActive ? 'Active' : 'Paused'}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={() => toggleOffer(o)} className="text-slate-700 underline cursor-pointer">
                        {o.isActive ? 'Pause' : 'Activate'}
                      </button>
                      <button type="button" onClick={() => deleteOffer(o.id)} className="text-red-700 inline-flex items-center gap-1 cursor-pointer" title="Delete offer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export function GovernanceModule({ notify }: RoleProps) {
  const [users, setUsers] = useState<Array<{ id: number; email: string; displayName: string; role: string; isActive: boolean }>>([]);
  const [logs, setLogs] = useState<Array<{ id: number; actorEmail: string; actorRole: string; action: string; summary: string; createdAt: string }>>([]);
  const [backups, setBackups] = useState<Array<{ id: number; label: string; createdAt: string; rowCounts: Record<string, number> }>>([]);
  const [settings, setSettings] = useState<Array<{ key: string; value: string; description: string }>>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<'COMPANY_OWNER' | 'EMPLOYEE'>('EMPLOYEE');

  const load = async () => {
    const [u, l, b, s] = await Promise.all([
      authFetch('/api/admin/users'),
      authFetch('/api/admin/audit-logs'),
      authFetch('/api/admin/backups'),
      authFetch('/api/admin/security'),
    ]);
    if (u.ok) setUsers((await u.json()).users ?? []);
    if (l.ok) setLogs((await l.json()).logs ?? []);
    if (b.ok) setBackups((await b.json()).backups ?? []);
    if (s.ok) setSettings((await s.json()).settings ?? []);
  };

  useEffect(() => { load(); }, []);

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/users/invite', {
      method: 'POST',
      body: JSON.stringify({ email: inviteEmail, displayName: inviteName, role: inviteRole }),
    });
    const data = await res.json();
    if (res.ok) {
      notify(`Invited ${inviteEmail} as ${inviteRole}.`);
      setInviteEmail('');
      setInviteName('');
      load();
    } else notify(data.error || 'Invite failed.', 'err');
  };

  const toggleUser = async (id: number, isActive: boolean) => {
    const res = await authFetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
    if (res.ok) { notify('Account status updated.'); load(); }
  };

  const createBackup = async () => {
    const res = await authFetch('/api/admin/backups', { method: 'POST', body: JSON.stringify({}) });
    if (res.ok) { notify('Database snapshot created.'); load(); }
  };

  const downloadBackup = async (id: number) => {
    const res = await authFetch(`/api/admin/backups/${id}/download`);
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `snehra-backup-${id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveSetting = async (key: string, value: string) => {
    const res = await authFetch(`/api/admin/security/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: JSON.stringify({ value }),
    });
    if (res.ok) notify(`Updated ${key}.`);
  };

  return (
    <div className="space-y-8">
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Team Accounts & RBAC</h2>
        <form onSubmit={invite} className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-6">
          <input required type="text" placeholder="Full Name" value={inviteName} onChange={(e) => setInviteName(e.target.value)} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          <input required type="email" placeholder="Google Email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as 'COMPANY_OWNER' | 'EMPLOYEE')} className="px-3 py-2 text-xs border border-slate-300 rounded-lg">
            <option value="EMPLOYEE">Employee (Approval Required)</option>
            <option value="COMPANY_OWNER">Company Owner (Restricted)</option>
          </select>
          <button type="submit" className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg cursor-pointer">Invite User</button>
        </form>
        <table className="w-full text-xs text-left">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr><th className="py-2">Name</th><th className="py-2">Email</th><th className="py-2">Role</th><th className="py-2">Status</th><th className="py-2">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="py-2.5">{u.displayName}</td>
                <td className="py-2.5 font-mono">{u.email}</td>
                <td className="py-2.5">{u.role}</td>
                <td className="py-2.5">{u.isActive ? 'Active' : 'Disabled'}</td>
                <td className="py-2.5">
                  {u.role !== 'SUPER_ADMIN' && (
                    <button type="button" onClick={() => toggleUser(u.id, !u.isActive)} className="text-slate-700 underline cursor-pointer">
                      {u.isActive ? 'Disable' : 'Reactivate'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-900">Backups & Snapshots</h2>
          <button type="button" onClick={createBackup} className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg cursor-pointer">Create Snapshot</button>
        </div>
        <div className="divide-y divide-slate-100 text-xs">
          {backups.map((b) => (
            <div key={b.id} className="py-3 flex items-center justify-between gap-4">
              <div>
                <p className="font-medium text-slate-900">{b.label}</p>
                <p className="text-slate-500 font-mono">{new Date(b.createdAt).toLocaleString()}</p>
              </div>
              <button type="button" onClick={() => downloadBackup(b.id)} className="text-slate-900 underline cursor-pointer">Download JSON</button>
            </div>
          ))}
          {backups.length === 0 && <p className="text-slate-500 py-3">No snapshots created yet.</p>}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Security Settings</h2>
        <div className="space-y-3 text-xs">
          {settings.map((s, i) => (
            <div key={s.key} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <p className="font-mono font-medium text-slate-900">{s.key}</p>
                <p className="text-slate-500">{s.description}</p>
              </div>
              <div className="flex gap-2">
                <input
                  value={s.value}
                  onChange={(e) => setSettings((p) => p.map((x, idx) => (idx === i ? { ...x, value: e.target.value } : x)))}
                  className="px-2.5 py-1.5 border border-slate-300 rounded w-28"
                />
                <button type="button" onClick={() => saveSetting(s.key, s.value)} className="px-3 py-1.5 bg-slate-900 text-white rounded cursor-pointer">Save</button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Immutable Audit Log</h2>
        <div className="overflow-x-auto max-h-80">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr><th className="py-2 pr-3">Time</th><th className="py-2 pr-3">Actor</th><th className="py-2 pr-3">Action</th><th className="py-2">Summary</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2 pr-3 font-mono whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="py-2 pr-3 font-mono">{l.actorEmail} ({l.actorRole})</td>
                  <td className="py-2 pr-3 font-mono">{l.action}</td>
                  <td className="py-2">{l.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
