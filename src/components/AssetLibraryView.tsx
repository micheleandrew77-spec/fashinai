import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CopyPlus,
  Download,
  Edit3,
  Eye,
  Loader2,
  Package,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { ActiveProject, GeneratedAsset } from '../types/fashion';
import { buildDeliverablesZip } from '../utils/packageZip';
import { imageUrlToDataUrl, svgMarkupToDataUrl, svgMarkupToPngDataUrl } from '../utils/svgToPng';
import { SectionBanner } from './SectionBanner';

interface AssetLibraryViewProps {
  project: ActiveProject;
  assets: GeneratedAsset[];
  onSaveAsset: (asset: Omit<GeneratedAsset, 'id' | 'version' | 'createdAt'>) => GeneratedAsset;
  onRenameAsset: (assetId: string, newTitle: string) => void;
  onDeleteAsset: (assetId: string) => void;
  onApproveAsset: (assetId: string) => void;
}

export const AssetLibraryView: React.FC<AssetLibraryViewProps> = ({
  project,
  assets,
  onSaveAsset,
  onRenameAsset,
  onDeleteAsset,
  onApproveAsset,
}) => {
  const [styleFilter, setStyleFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [previewAsset, setPreviewAsset] = useState<GeneratedAsset | null>(null);
  const [modifyAsset, setModifyAsset] = useState<GeneratedAsset | null>(null);
  const [modifyInstruction, setModifyInstruction] = useState('');
  const [modifyPromptText, setModifyPromptText] = useState('');
  const [isModifying, setIsModifying] = useState(false);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<GeneratedAsset | null>(null);
  const [isZipping, setIsZipping] = useState(false);

  const filteredAssets = useMemo(() => {
    return assets.filter((a) => {
      const sMatch = styleFilter === 'ALL' || a.styleCode === styleFilter;
      const cMatch = categoryFilter === 'ALL' || a.assetCategory === categoryFilter;
      return sMatch && cMatch;
    });
  }, [assets, styleFilter, categoryFilter]);

  const categories = useMemo(() => {
    const set = new Set(assets.map((a) => a.assetCategory));
    return ['ALL', ...Array.from(set)];
  }, [assets]);

  const handleDownloadAsset = async (asset: GeneratedAsset) => {
    const dataUrl = asset.pngDataUrl || (asset.imageUrl ? await imageUrlToDataUrl(asset.imageUrl) : '');
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = asset.filename || `${asset.styleCode}_v${asset.version}.png`;
    a.click();
  };

  const handleDownloadAllZip = async () => {
    setIsZipping(true);
    try {
      const blob = await buildDeliverablesZip(project, project.styles, assets, {
        includeTechPack: true,
        includeProductionXlsx: true,
        includeProcessSummary: true,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.name.replace(/\s+/g, '_')}_FULL-OUTPUT-PACKAGE.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsZipping(false);
    }
  };

  const openModifyModal = (asset: GeneratedAsset) => {
    setModifyAsset(asset);
    setModifyPromptText(asset.prompt);
    setModifyInstruction('');
  };

  const handleModifyOrRegenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modifyAsset) return;
    const style = project.styles.find((s) => s.id === modifyAsset.styleId);
    if (!style) return;

    setIsModifying(true);
    try {
      const refUrl = style.referenceImages[0]?.dataUrl || '';
      const referenceImageDataUrl = refUrl ? await imageUrlToDataUrl(refUrl) : '';
      const cw = style.colourways.find((c) => c.name === modifyAsset.colourway) || style.colourways[0];

      const res = await fetch('/api/generate/artwork', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          style,
          finalPrompt: modifyPromptText,
          outputType: modifyAsset.outputType || 'Realistic 3D Garment Render',
          visualDirection: modifyAsset.visualDirection || 'Heritage-Inspired Apparel',
          viewAngle: modifyAsset.viewAngle || 'Front View',
          colourway: cw,
          mode: 'modify',
          modificationInstruction: modifyInstruction.trim() || 'Refine detail and regenerate new version.',
          referenceImageDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Modification failed.');

      const first = data.concepts?.[0];
      if (first?.svgMarkup) {
        const svgUrl = svgMarkupToDataUrl(first.svgMarkup);
        const pngUrl = await svgMarkupToPngDataUrl(first.svgMarkup, 1200, 1500);
        onSaveAsset({
          projectName: project.name,
          styleId: style.id,
          styleCode: style.styleCode,
          garmentCategory: style.garmentCategory,
          colourway: modifyAsset.colourway,
          assetCategory: 'Modified Version',
          outputType: modifyAsset.outputType,
          visualDirection: modifyAsset.visualDirection,
          viewAngle: modifyAsset.viewAngle,
          title: `${modifyAsset.title} (Modified)`,
          filename: `${style.styleCode}_MODIFIED.png`,
          imageUrl: svgUrl,
          svgMarkup: first.svgMarkup,
          pngDataUrl: pngUrl,
          prompt: modifyPromptText,
          referenceFiles: modifyAsset.referenceFiles,
          modelOrProvider: data.model || 'gemini-4-hydrogen',
          approvalStatus: 'Preview Only',
          provenance: 'AI GENERATED',
          artworkMeta: first.artworkMeta,
          notes: modifyInstruction.trim(),
        });
      }
      setModifyAsset(null);
    } finally {
      setIsModifying(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionBanner
        sectionKicker={`ASSET LIBRARY · ${assets.length} VERSIONED ITEMS · SOURCE LOCKED`}
        title="Asset Library & Garment Archive"
        subtitle="Original source references remain locked. Browse, modify, approve, and export complete style packages organized by category and style code."
        imageSrc="/src/assets/images/banner_asset_library_1796632748213.jpg"
        imageAlt="Modern Fashion Archive and Textile Library"
        actions={
          <button
            type="button"
            onClick={handleDownloadAllZip}
            disabled={isZipping}
            className="btn-neon-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg disabled:opacity-50 whitespace-nowrap"
          >
            {isZipping ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Package className="w-3.5 h-3.5" />}
            Download Complete Package (.ZIP)
          </button>
        }
      />

      <section className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-300">
          Showing <span className="font-mono font-semibold text-cyan-300">{filteredAssets.length}</span> of {assets.length} assets
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            value={styleFilter}
            onChange={(e) => setStyleFilter(e.target.value)}
            className="px-3 py-2 text-xs text-white border border-white/15 rounded-lg bg-[#0F172A]"
          >
            <option value="ALL">All Styles</option>
            {project.styles.map((s) => (
              <option key={s.id} value={s.styleCode}>
                {s.styleCode}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs text-white border border-white/15 rounded-lg bg-[#0F172A]"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All Categories' : c}
              </option>
            ))}
          </select>
        </div>
      </section>

      {filteredAssets.length === 0 ? (
        <section className="glass-panel rounded-2xl p-10 text-center space-y-2">
          <div className="text-sm font-semibold text-white">No Assets Stored Yet</div>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Attach reference photos in Project Studio or generate concepts, renders, technical flats, and graphics in Single Studio or Batch Queue to populate your versioned library.
          </p>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredAssets.map((asset) => {
            const isProtectedSource = asset.assetCategory === 'Original Reference';
            return (
            <div key={asset.id} className="glass-panel rounded-2xl overflow-hidden flex flex-col hover:border-cyan-400/45 transition-all">
              <div className="aspect-[4/5] bg-[#ECEFF4] border-b border-white/10 p-3 flex items-center justify-center">
                {asset.imageUrl ? (
                  <img
                    src={asset.imageUrl}
                    alt={asset.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-xs text-slate-500">Document Asset</div>
                )}
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span className="font-mono font-semibold text-cyan-300">{asset.styleCode}</span>
                    <span className="font-mono">v{asset.version} · {asset.createdAt}</span>
                  </div>

                  {renamingId === asset.id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        className="flex-1 px-2 py-1 text-xs text-white bg-black/40 border border-white/25 rounded"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (renameDraft.trim()) onRenameAsset(asset.id, renameDraft.trim());
                          setRenamingId(null);
                        }}
                        className="btn-neon-primary px-2.5 py-1 text-xs rounded"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <h3 className="text-sm font-semibold text-white line-clamp-1">{asset.title}</h3>
                  )}

                  <div className="text-xs text-slate-300">
                    {asset.assetCategory} · {asset.colourway}
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-1">
                    <span className="font-mono text-slate-400">{asset.provenance}</span>
                    <span
                      className={`font-medium ${
                        asset.approvalStatus === 'Approved' || asset.approvalStatus === 'Source Authority'
                          ? 'text-emerald-300'
                          : 'text-amber-300'
                      }`}
                    >
                      {asset.approvalStatus}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewAsset(asset)}
                    className="btn-neon-ghost inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md"
                  >
                    <Eye className="w-3 h-3" /> Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadAsset(asset)}
                    className="btn-neon-ghost inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md"
                  >
                    <Download className="w-3 h-3" /> Download
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(asset.id);
                      setRenameDraft(asset.title);
                    }}
                    className="btn-neon-ghost inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md"
                  >
                    <Edit3 className="w-3 h-3" /> Rename
                  </button>
                  {!isProtectedSource && (
                    <>
                      <button
                        type="button"
                        onClick={() => openModifyModal(asset)}
                        className="btn-neon-ghost inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md"
                      >
                        <Wand2 className="w-3 h-3 text-cyan-300" /> Modify / New Ver
                      </button>
                      {asset.approvalStatus !== 'Approved' && (
                        <button
                          type="button"
                          onClick={() => onApproveAsset(asset.id)}
                          className="btn-neon-emerald inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Approve
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(asset)}
                        className="btn-neon-danger inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        </section>
      )}

      {/* Preview Modal */}
      {previewAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
          <div className="w-full max-w-3xl glass-panel rounded-2xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
              <div className="text-sm font-semibold text-white">
                {previewAsset.styleCode} — {previewAsset.title} (v{previewAsset.version})
              </div>
              <button type="button" onClick={() => setPreviewAsset(null)} className="btn-neon-ghost p-1.5 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 max-h-[80vh] overflow-y-auto">
              <div className="aspect-[4/5] bg-[#ECEFF4] border border-white/15 rounded-lg p-3 flex items-center justify-center">
                {previewAsset.imageUrl && (
                  <img
                    src={previewAsset.imageUrl}
                    alt={previewAsset.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                )}
              </div>
              <div className="space-y-3 text-xs text-slate-200">
                <div><span className="text-slate-400">Category:</span> <strong className="text-white">{previewAsset.assetCategory}</strong></div>
                <div><span className="text-slate-400">Colourway:</span> <strong className="text-white">{previewAsset.colourway}</strong></div>
                <div><span className="text-slate-400">Model:</span> <span className="font-mono text-cyan-300">{previewAsset.modelOrProvider}</span></div>
                <div><span className="text-slate-400">Provenance:</span> <span className="font-mono">{previewAsset.provenance}</span></div>
                <div><span className="text-slate-400">Reference Files:</span> {previewAsset.referenceFiles.join(', ') || 'Source Project'}</div>
                <div>
                  <span className="text-slate-400 block mb-1">Prompt Used:</span>
                  <div className="p-3 bg-black/35 border border-white/10 rounded-lg font-mono text-[11px] max-h-48 overflow-y-auto text-slate-200">
                    {previewAsset.prompt}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadAsset(previewAsset)}
                  className="btn-neon-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg"
                >
                  <Download className="w-3.5 h-3.5" /> Download PNG
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modify / New Version Modal */}
      {modifyAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
          <div className="w-full max-w-lg glass-panel rounded-2xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
              <div className="text-sm font-semibold text-white">
                Modify Image / Create New Version — {modifyAsset.styleCode}
              </div>
              <button type="button" onClick={() => setModifyAsset(null)} className="btn-neon-ghost p-1.5 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleModifyOrRegenerate} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-300 mb-1">Modification Instruction</label>
                <input
                  type="text"
                  value={modifyInstruction}
                  onChange={(e) => setModifyInstruction(e.target.value)}
                  placeholder="e.g. Emphasize contrast collar tipping and add enlarged cuff detail callout"
                  className="w-full px-3 py-2 text-white bg-white/[0.05] border border-white/15 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300 mb-1">Updated Generation Prompt</label>
                <textarea
                  rows={4}
                  value={modifyPromptText}
                  onChange={(e) => setModifyPromptText(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-white bg-black/35 border border-white/15 rounded-lg"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModifyAsset(null)}
                  className="btn-neon-ghost px-3.5 py-2 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isModifying}
                  className="btn-neon-primary inline-flex items-center gap-1.5 px-4 py-2 font-semibold rounded-lg disabled:opacity-50"
                >
                  {isModifying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CopyPlus className="w-3.5 h-3.5" />}
                  {isModifying ? 'Generating Version...' : 'Generate New Version'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
          <div className="w-full max-w-md glass-panel rounded-2xl p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-semibold text-white">Confirm Asset Deletion</h3>
            <p className="text-xs text-slate-300">
              Delete <strong className="text-white">{deleteTarget.title}</strong> (v{deleteTarget.version}) from the Asset Library? Original source references remain untouched.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="btn-neon-ghost px-3.5 py-2 text-xs font-medium rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteAsset(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="btn-neon-danger px-3.5 py-2 text-xs font-medium rounded-lg"
              >
                Delete Version
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
