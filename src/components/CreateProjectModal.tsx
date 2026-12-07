import React, { useState } from 'react';
import { Image as ImageIcon, Plus, X } from 'lucide-react';
import { ActiveProject, GarmentStyle, ReferenceImageItem } from '../types/fashion';
import { createGarmentStyle, createManualProject, readFileAsDataUrl } from '../utils/styleFactory';

interface CreateProjectModalProps {
  isOpen: boolean;
  mode: 'project' | 'style';
  onClose: () => void;
  onProjectCreated: (project: ActiveProject) => void;
  onStyleAdded: (style: GarmentStyle) => void;
}

const SILHOUETTES: Array<{ value: GarmentStyle['silhouetteType']; label: string }> = [
  { value: 'polo', label: 'Polo Shirt' },
  { value: 'tee', label: 'T-Shirt / Jersey' },
  { value: 'hoodie', label: 'Hoodie / Fleece' },
  { value: 'overshirt', label: 'Overshirt' },
  { value: 'jacket', label: 'Jacket / Outerwear' },
  { value: 'trouser', label: 'Trouser / Bottom' },
  { value: 'dress', label: 'Dress / One-Piece' },
];

export const CreateProjectModal: React.FC<CreateProjectModalProps> = ({
  isOpen,
  mode,
  onClose,
  onProjectCreated,
  onStyleAdded,
}) => {
  const [projectName, setProjectName] = useState('');
  const [collectionName, setCollectionName] = useState('');
  const [season, setSeason] = useState('');

  const [styleCode, setStyleCode] = useState('');
  const [styleName, setStyleName] = useState('');
  const [garmentCategory, setGarmentCategory] = useState('Knitwear / Polo Shirt');
  const [silhouetteType, setSilhouetteType] = useState<GarmentStyle['silhouetteType']>('polo');
  const [fabricComposition, setFabricComposition] = useState('');
  const [fabricConstructionGsm, setFabricConstructionGsm] = useState('');
  const [mainBodyColour, setMainBodyColour] = useState('');
  const [mainBodyHex, setMainBodyHex] = useState('#1E293B');
  const [contrastColours, setContrastColours] = useState('');
  const [contrastHex, setContrastHex] = useState('#E2E8F0');
  const [collarCuffSpec, setCollarCuffSpec] = useState('');
  const [placketButtonSpec, setPlacketButtonSpec] = useState('');
  const [printEmbroiderySpec, setPrintEmbroiderySpec] = useState('');
  const [exactArtworkText, setExactArtworkText] = useState('');
  const [quantity, setQuantity] = useState('');
  const [writtenInstructions, setWrittenInstructions] = useState('');
  const [referenceImages, setReferenceImages] = useState<ReferenceImageItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    const loaded: ReferenceImageItem[] = [];
    for (const file of selected.slice(0, 6)) {
      const dataUrl = await readFileAsDataUrl(file);
      loaded.push({
        id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        dataUrl,
        provenance: 'SOURCE SUPPLIED',
        sourcePage: 'Direct Studio Upload',
      });
    }
    setReferenceImages((prev) => [...prev, ...loaded].slice(0, 6));
  };

  const removeImage = (id: string) => {
    setReferenceImages((prev) => prev.filter((img) => img.id !== id));
  };

  const resetForm = () => {
    setProjectName('');
    setCollectionName('');
    setSeason('');
    setStyleCode('');
    setStyleName('');
    setFabricComposition('');
    setFabricConstructionGsm('');
    setMainBodyColour('');
    setContrastColours('');
    setCollarCuffSpec('');
    setPlacketButtonSpec('');
    setPrintEmbroiderySpec('');
    setExactArtworkText('');
    setQuantity('');
    setWrittenInstructions('');
    setReferenceImages([]);
    setErrorMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'project' && !projectName.trim()) {
      setErrorMsg('Enter a project name.');
      return;
    }
    if (!styleCode.trim()) {
      setErrorMsg('Enter a style code (e.g. SS27-PL-001).');
      return;
    }

    const styleInput = {
      styleCode,
      styleName: styleName || styleCode,
      garmentCategory,
      silhouetteType,
      writtenInstructions,
      fabricComposition,
      fabricConstructionGsm,
      mainBodyColour,
      mainBodyHex,
      contrastColours,
      contrastHex,
      collarCuffSpec,
      placketButtonSpec,
      printEmbroiderySpec,
      exactArtworkText,
      quantity,
      referenceImages,
    };

    if (mode === 'project') {
      const newProject = createManualProject({
        name: projectName,
        collectionName,
        season,
        initialStyle: styleInput,
      });
      onProjectCreated(newProject);
    } else {
      const newStyle = createGarmentStyle(styleInput);
      onStyleAdded(newStyle);
    }

    resetForm();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div className="w-full max-w-3xl glass-panel rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="text-lg font-semibold text-white">
              {mode === 'project' ? 'Create New Fashion Project' : 'Add Garment Style to Active Project'}
            </h2>
            <p className="text-xs text-slate-400">
              Enter your real garment specifications and attach studio photos or CAD sketches. Unspecified measurements stay marked TBD.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-neon-ghost p-2 rounded-lg"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto text-xs">
          {mode === 'project' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-4 border-b border-white/10">
              <div>
                <label className="block font-medium text-slate-300 mb-1">Project Name *</label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="e.g. Menswear Core Capsule"
                  className="w-full px-3 py-2 text-sm text-white bg-white/[0.05] border border-white/15 rounded-lg placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300 mb-1">Collection / Line</label>
                <input
                  type="text"
                  value={collectionName}
                  onChange={(e) => setCollectionName(e.target.value)}
                  placeholder="e.g. Resort Tailored Knits"
                  className="w-full px-3 py-2 text-sm text-white bg-white/[0.05] border border-white/15 rounded-lg placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300 mb-1">Season</label>
                <input
                  type="text"
                  value={season}
                  onChange={(e) => setSeason(e.target.value)}
                  placeholder="e.g. SS27"
                  className="w-full px-3 py-2 text-sm text-white bg-white/[0.05] border border-white/15 rounded-lg placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block font-medium text-slate-300 mb-1">Style Code *</label>
              <input
                type="text"
                value={styleCode}
                onChange={(e) => setStyleCode(e.target.value)}
                placeholder="e.g. SS27-PL-104"
                className="w-full px-3 py-2 text-white font-mono bg-white/[0.05] border border-white/15 rounded-lg placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-300 mb-1">Style Name</label>
              <input
                type="text"
                value={styleName}
                onChange={(e) => setStyleName(e.target.value)}
                placeholder="e.g. Mercerized Pique Tipped Polo"
                className="w-full px-3 py-2 text-white bg-white/[0.05] border border-white/15 rounded-lg placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Silhouette Block</label>
              <select
                value={silhouetteType}
                onChange={(e) => setSilhouetteType(e.target.value as GarmentStyle['silhouetteType'])}
                className="w-full px-3 py-2 text-white bg-[#0F172A] border border-white/15 rounded-lg"
              >
                {SILHOUETTES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-300 mb-1">Garment Category</label>
              <input
                type="text"
                value={garmentCategory}
                onChange={(e) => setGarmentCategory(e.target.value)}
                placeholder="e.g. Knitwear / Polo Shirt"
                className="w-full px-3 py-2 text-white bg-white/[0.05] border border-white/15 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Fabric Composition</label>
              <input
                type="text"
                value={fabricComposition}
                onChange={(e) => setFabricComposition(e.target.value)}
                placeholder="e.g. 100% Combed Cotton"
                className="w-full px-3 py-2 text-white bg-white/[0.05] border border-white/15 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Construction & GSM</label>
              <input
                type="text"
                value={fabricConstructionGsm}
                onChange={(e) => setFabricConstructionGsm(e.target.value)}
                placeholder="e.g. Pique Knit · 220 GSM"
                className="w-full px-3 py-2 text-white bg-white/[0.05] border border-white/15 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-300 mb-1">Main Body Colour & Swatch</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={mainBodyHex}
                  onChange={(e) => setMainBodyHex(e.target.value)}
                  className="w-10 h-9 rounded border border-white/20 bg-transparent cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={mainBodyColour}
                  onChange={(e) => setMainBodyColour(e.target.value)}
                  placeholder="e.g. Midnight Navy"
                  className="flex-1 px-3 py-2 text-white bg-white/[0.05] border border-white/15 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Contrast / Trim Colour</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={contrastHex}
                  onChange={(e) => setContrastHex(e.target.value)}
                  className="w-10 h-9 rounded border border-white/20 bg-transparent cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={contrastColours}
                  onChange={(e) => setContrastColours(e.target.value)}
                  placeholder="e.g. Ecru Tipping / None"
                  className="flex-1 px-3 py-2 text-white bg-white/[0.05] border border-white/15 rounded-lg"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-300 mb-1">Collar & Cuff Spec</label>
              <input
                type="text"
                value={collarCuffSpec}
                onChange={(e) => setCollarCuffSpec(e.target.value)}
                placeholder="e.g. 1x1 flat-knit rib collar"
                className="w-full px-3 py-2 text-white bg-white/[0.05] border border-white/15 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Placket & Buttons</label>
              <input
                type="text"
                value={placketButtonSpec}
                onChange={(e) => setPlacketButtonSpec(e.target.value)}
                placeholder="e.g. 3-button box placket"
                className="w-full px-3 py-2 text-white bg-white/[0.05] border border-white/15 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Order Quantity</label>
              <input
                type="text"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="e.g. 1,000 pcs"
                className="w-full px-3 py-2 text-white bg-white/[0.05] border border-white/15 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-300 mb-1">Print / Embroidery Spec</label>
              <input
                type="text"
                value={printEmbroiderySpec}
                onChange={(e) => setPrintEmbroiderySpec(e.target.value)}
                placeholder="e.g. Left chest tonal satin stitch crest"
                className="w-full px-3 py-2 text-white bg-white/[0.05] border border-white/15 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Exact Artwork Text (Optional)</label>
              <input
                type="text"
                value={exactArtworkText}
                onChange={(e) => setExactArtworkText(e.target.value)}
                placeholder="Exact spelling if text appears on garment"
                className="w-full px-3 py-2 text-white bg-white/[0.05] border border-white/15 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-300 mb-1">
              Written Garment Instructions & Construction Notes
            </label>
            <textarea
              rows={3}
              value={writtenInstructions}
              onChange={(e) => setWrittenInstructions(e.target.value)}
              placeholder="Describe garment silhouette, fit block, seam finishes, stripe orientation, and special assembly rules..."
              className="w-full px-3 py-2 text-sm text-white bg-white/[0.05] border border-white/15 rounded-lg placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-300 mb-1.5">
              Garment Reference Photos / CAD Sketches (Optional)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="btn-neon-ghost inline-flex items-center gap-2 px-3.5 py-2 rounded-lg cursor-pointer">
                <ImageIcon className="w-4 h-4 text-cyan-300" />
                Attach Reference Images
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
              {referenceImages.map((img) => (
                <div
                  key={img.id}
                  className="flex items-center gap-2 px-2.5 py-1.5 glass-subpanel rounded-lg"
                >
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    className="w-8 h-8 rounded object-cover"
                  />
                  <span className="max-w-[120px] truncate text-slate-200">{img.name}</span>
                  <button
                    type="button"
                    onClick={() => removeImage(img.id)}
                    className="text-slate-400 hover:text-red-400"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-500/15 border border-red-400/40 rounded-lg text-red-200">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="btn-neon-ghost px-4 py-2 rounded-lg font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-neon-primary inline-flex items-center gap-1.5 px-5 py-2 rounded-lg font-semibold"
            >
              <Plus className="w-4 h-4" />
              {mode === 'project' ? 'Create & Open Project' : 'Add Style to Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
