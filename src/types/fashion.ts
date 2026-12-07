export type ProvenanceLabel =
  | 'SOURCE SUPPLIED'
  | 'AI GENERATED'
  | 'PROFESSIONAL RECOMMENDATION'
  | 'TO BE CONFIRMED'
  | 'APPROVED BY USER';

export type OutputCategory =
  | 'Realistic 3D Garment Render'
  | 'Fashion Graphics & Print Artwork'
  | 'Technical Flats'
  | 'Colourway Development'
  | 'Seamless Repeat Artwork'
  | 'Detail Visualization';

export type VisualDirection =
  | 'Premium Minimal Fashion'
  | 'Contemporary Sportswear'
  | 'Luxury Casualwear'
  | 'Streetwear'
  | 'Modern Commercial Fashion'
  | 'Heritage-Inspired Apparel'
  | 'Technical Performance Apparel'
  | 'Fashion Editorial Presentation';

export type ViewAngle =
  | 'Front View'
  | 'Back View'
  | 'Front & Back Composite'
  | 'Three-Quarter View'
  | 'Side Profile'
  | 'Collar & Placket Close-Up'
  | 'Cuff & Hem Detail'
  | 'Print & Embroidery Placement';

export interface ReferenceImageItem {
  id: string;
  name: string;
  dataUrl: string;
  provenance: ProvenanceLabel;
  sourcePage?: string;
}

export interface ColourwaySpec {
  id: string;
  name: string;
  code: string;
  mainBodyColour: string;
  mainBodyHex: string;
  contrastColour: string;
  contrastHex: string;
  collarColour: string;
  cuffColour: string;
  placketColour: string;
  stitchingColour: string;
  printColours: string;
  isVisualEstimate: boolean;
}

export interface StyleConflict {
  id: string;
  field: string;
  writtenInstruction: string;
  visualReferenceDetail: string;
  resolved: boolean;
  resolutionNote?: string;
}

export interface QCCheckItem {
  id: number;
  criterion: string;
  status: 'Verified' | 'Pending Review' | 'Revision Required';
  note: string;
}

export interface BomLineItem {
  component: string;
  materialDescription: string;
  composition: string;
  fabricConstruction: string;
  gsm: string;
  colour: string;
  trimDescription: string;
  supplierRef: string;
  consumption: string;
  approvalStatus: string;
  provenance: ProvenanceLabel;
}

export interface MeasurementRow {
  pomCode: string;
  location: string;
  sizes: Record<string, string>;
  sampleMeasurement: string;
  tolerance: string;
  remarks: string;
  provenance: ProvenanceLabel;
}

export interface SewingOperationRow {
  opNo: string;
  description: string;
  component: string;
  machineType: string;
  attachmentFolder: string;
  stitchType: string;
  qualityCheckpoint: string;
  remarks: string;
  requiresConfirmation: boolean;
}

export interface GarmentStyle {
  id: string;
  styleCode: string;
  styleName: string;
  garmentCategory: string;
  silhouetteType: 'polo' | 'hoodie' | 'overshirt' | 'tee' | 'trouser' | 'dress' | 'jacket';
  sourcePageOrSlide: string;
  referenceImages: ReferenceImageItem[];
  writtenInstructions: string;
  fabricComposition: string;
  fabricConstructionGsm: string;
  mainBodyColour: string;
  mainBodyHex: string;
  contrastColours: string;
  contrastHex: string;
  collarCuffSpec: string;
  placketButtonSpec: string;
  printEmbroiderySpec: string;
  exactArtworkText: string;
  neckTapeInternalSpec: string;
  specialConstruction: string;
  quantity: string;
  referenceIdentifiers: string;
  colourways: ColourwaySpec[];
  conflicts: StyleConflict[];
  missingInformation: string[];
  confirmedByUser: boolean;
  approvedForProduction: boolean;
  qcChecks: QCCheckItem[];
  bom: BomLineItem[];
  measurements: MeasurementRow[];
  labelsBranding: {
    mainLabel: string;
    sizeLabel: string;
    careLabel: string;
    brandLogo: string;
    positioning: string;
    applicationMethod: string;
  };
  productionDetails: {
    sampleStatus: string;
    fabricInspectionNotes: string;
    relaxationRequirement: string;
    cuttingNotes: string;
    stripeOrPatternMatching: string;
    printEmbroideryNotes: string;
    sewingSequence: SewingOperationRow[];
    packingNotes: string;
    productionRisks: string[];
    approvals: Record<string, 'Pending' | 'Approved' | 'To Be Confirmed'>;
  };
}

export interface SourceFileRecord {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  parseStatus: 'Analyzed' | 'Partial' | 'Unsupported / Missing';
  summary: string;
}

export interface ActiveProject {
  id: string;
  name: string;
  collectionName: string;
  season: string;
  revision: string;
  uploadedAt: string;
  updatedAt?: string;
  sourceFiles: SourceFileRecord[];
  styles: GarmentStyle[];
}

export type AssetCategory =
  | 'Original Reference'
  | 'Concept Preview'
  | 'Selected Concept'
  | 'Final Garment Render'
  | 'Front & Back View'
  | 'Detail Visualization'
  | 'Graphic Artwork'
  | 'Technical Flat'
  | 'Colourway Image'
  | 'Repeat Pattern'
  | 'Tech Pack PDF'
  | 'Production Details XLSX'
  | 'Modified Version';

export interface ArtworkSpecMetadata {
  artworkName: string;
  placement: string;
  method: string;
  colourPalette: string[];
  repeatStatus: string;
  dimensions: string;
  productionNotes: string;
}

export type AspectRatioOption = '16x9' | '9x16' | '4x4' | '1x1' | '11x8';

export const ASPECT_RATIO_SPECS: Record<
  AspectRatioOption,
  { label: string; width: number; height: number; viewBox: string; cssAspect: string; desc: string }
> = {
  '16x9': {
    label: '16x9',
    width: 1600,
    height: 900,
    viewBox: '0 0 1600 900',
    cssAspect: 'aspect-video',
    desc: 'Widescreen Studio (1600×900)',
  },
  '9x16': {
    label: '9x16',
    width: 900,
    height: 1600,
    viewBox: '0 0 900 1600',
    cssAspect: 'aspect-[9/16]',
    desc: 'Vertical Runway (900×1600)',
  },
  '4x4': {
    label: '4x4',
    width: 1200,
    height: 1200,
    viewBox: '0 0 1200 1200',
    cssAspect: 'aspect-square',
    desc: 'High-Res Square (1200×1200)',
  },
  '1x1': {
    label: '1x1',
    width: 1000,
    height: 1000,
    viewBox: '0 0 1000 1000',
    cssAspect: 'aspect-square',
    desc: 'Standard Square (1000×1000)',
  },
  '11x8': {
    label: '11x8',
    width: 1100,
    height: 800,
    viewBox: '0 0 1100 800',
    cssAspect: 'aspect-[11/8]',
    desc: 'Lookbook Sheet (1100×800)',
  },
};

export interface GeneratedAsset {
  id: string;
  projectId?: string;
  projectName: string;
  styleId: string;
  styleCode: string;
  garmentCategory: string;
  colourway: string;
  assetCategory: AssetCategory;
  outputType?: OutputCategory;
  visualDirection?: VisualDirection;
  viewAngle?: ViewAngle;
  aspectRatio?: AspectRatioOption;
  title: string;
  filename: string;
  imageUrl?: string;
  svgMarkup?: string;
  pngDataUrl?: string;
  prompt: string;
  referenceFiles: string[];
  modelOrProvider: string;
  version: number;
  approvalStatus: 'Preview Only' | 'Selected Concept' | 'Approved' | 'Needs Revision' | 'Source Authority';
  provenance: ProvenanceLabel;
  createdAt: string;
  artworkMeta?: ArtworkSpecMetadata;
  notes?: string;
}

export type BatchItemStatus =
  | 'Waiting'
  | 'Preparing references'
  | 'Generating'
  | 'Completed'
  | 'Failed'
  | 'Needs review';

export interface BatchTaskItem {
  id: string;
  styleId: string;
  styleCode: string;
  styleName: string;
  garmentCategory: string;
  colourwayName: string;
  outputType: OutputCategory;
  visualDirection: VisualDirection;
  aspectRatio: AspectRatioOption;
  variationNumber: number;
  individualOverridePrompt: string;
  constructedPrompt: string;
  status: BatchItemStatus;
  errorMessage?: string;
  assetId?: string;
  previewImageUrl?: string;
}
