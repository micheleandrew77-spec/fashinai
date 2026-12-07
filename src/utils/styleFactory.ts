import { ActiveProject, GarmentStyle, QCCheckItem, ReferenceImageItem } from '../types/fashion';

export function createDefaultQcChecks(): QCCheckItem[] {
  const criteria = [
    'Correct garment silhouette',
    'Correct garment category',
    'Correct collar and cuff',
    'Correct placket and button configuration',
    'Correct number and placement of buttons',
    'Correct fabric appearance',
    'Correct body and contrast colours',
    'Correct stripe direction and placement',
    'Correct print artwork',
    'Correct embroidery design',
    'Correct neck tape',
    'Correct logo treatment',
    'Correct sleeve and hem details',
    'Correct front and back relationship',
    'Correct colourway consistency',
  ];
  return criteria.map((criterion, idx) => ({
    id: idx + 1,
    criterion,
    status: 'Pending Review',
    note: 'Awaiting generated artwork and source verification.',
  }));
}

export interface NewStyleInput {
  styleCode: string;
  styleName: string;
  garmentCategory: string;
  silhouetteType: GarmentStyle['silhouetteType'];
  sourcePageOrSlide?: string;
  writtenInstructions: string;
  fabricComposition?: string;
  fabricConstructionGsm?: string;
  mainBodyColour?: string;
  mainBodyHex?: string;
  contrastColours?: string;
  contrastHex?: string;
  collarCuffSpec?: string;
  placketButtonSpec?: string;
  printEmbroiderySpec?: string;
  exactArtworkText?: string;
  neckTapeInternalSpec?: string;
  specialConstruction?: string;
  quantity?: string;
  referenceIdentifiers?: string;
  referenceImages?: ReferenceImageItem[];
}

export function createGarmentStyle(input: NewStyleInput): GarmentStyle {
  const code = input.styleCode.trim().toUpperCase() || `STYLE-${Date.now().toString().slice(-4)}`;
  const bodyColour = input.mainBodyColour?.trim() || 'TBD';
  const bodyHex = input.mainBodyHex?.trim() || '#1E293B';
  const contrastColour = input.contrastColours?.trim() || 'None';
  const contrastHex = input.contrastHex?.trim() || '#E2E8F0';
  const fabricComp = input.fabricComposition?.trim() || 'TBD / TO BE CONFIRMED';
  const fabricGsm = input.fabricConstructionGsm?.trim() || 'TBD / TO BE CONFIRMED';

  return {
    id: `style_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    styleCode: code,
    styleName: input.styleName.trim() || code,
    garmentCategory: input.garmentCategory.trim() || 'Apparel',
    silhouetteType: input.silhouetteType || 'tee',
    sourcePageOrSlide: input.sourcePageOrSlide?.trim() || 'Manual Studio Brief',
    referenceImages: input.referenceImages ?? [],
    writtenInstructions: input.writtenInstructions.trim() || 'No written instructions added yet.',
    fabricComposition: fabricComp,
    fabricConstructionGsm: fabricGsm,
    mainBodyColour: bodyColour,
    mainBodyHex: bodyHex,
    contrastColours: contrastColour,
    contrastHex,
    collarCuffSpec: input.collarCuffSpec?.trim() || 'TBD / TO BE CONFIRMED',
    placketButtonSpec: input.placketButtonSpec?.trim() || 'None / TBD',
    printEmbroiderySpec: input.printEmbroiderySpec?.trim() || 'None / TBD',
    exactArtworkText: input.exactArtworkText?.trim() || '',
    neckTapeInternalSpec: input.neckTapeInternalSpec?.trim() || 'TBD / TO BE CONFIRMED',
    specialConstruction: input.specialConstruction?.trim() || 'Standard construction — confirm at proto',
    quantity: input.quantity?.trim() || 'TBD / TO BE CONFIRMED',
    referenceIdentifiers: input.referenceIdentifiers?.trim() || code,
    colourways: [
      {
        id: `cw_${Date.now()}_0`,
        name: bodyColour === 'TBD' ? 'Primary Colourway' : bodyColour,
        code: 'CW-01 (Confirm Lab Dip)',
        mainBodyColour: bodyColour,
        mainBodyHex: bodyHex,
        contrastColour,
        contrastHex,
        collarColour: bodyColour,
        cuffColour: bodyColour,
        placketColour: bodyColour,
        stitchingColour: 'DTM',
        printColours: 'TBD',
        isVisualEstimate: true,
      },
    ],
    conflicts: [],
    missingInformation: [
      'Exact Pantone TCX codes & lab-dip approvals',
      'Graded measurement specification table (S–XL) and tolerances',
      'Supplier trim references & consumption per garment',
    ],
    confirmedByUser: false,
    approvedForProduction: false,
    qcChecks: createDefaultQcChecks(),
    bom: [
      {
        component: 'Main Body Fabric',
        materialDescription: fabricGsm,
        composition: fabricComp,
        fabricConstruction: fabricGsm,
        gsm: fabricGsm,
        colour: bodyColour,
        trimDescription: '-',
        supplierRef: 'TBD / TO BE CONFIRMED',
        consumption: 'TBD / TO BE CONFIRMED',
        approvalStatus: 'Pending Lab Dip',
        provenance: 'SOURCE SUPPLIED',
      },
    ],
    measurements: [
      {
        pomCode: 'POM-01',
        location: '1/2 Chest Width (2.5cm below armhole)',
        sizes: { S: 'TBD', M: 'TBD', L: 'TBD', XL: 'TBD' },
        sampleMeasurement: 'TBD / TO BE CONFIRMED',
        tolerance: 'TBD',
        remarks: 'Enter graded measurements when pattern block is ready',
        provenance: 'TO BE CONFIRMED',
      },
      {
        pomCode: 'POM-02',
        location: 'Center Back Length (HSP to Hem)',
        sizes: { S: 'TBD', M: 'TBD', L: 'TBD', XL: 'TBD' },
        sampleMeasurement: 'TBD / TO BE CONFIRMED',
        tolerance: 'TBD',
        remarks: 'Enter graded measurements when pattern block is ready',
        provenance: 'TO BE CONFIRMED',
      },
    ],
    labelsBranding: {
      mainLabel: 'Woven main neck label (TBD)',
      sizeLabel: 'Size tab (TBD)',
      careLabel: 'Care & content label (TBD)',
      brandLogo: input.exactArtworkText?.trim() || 'Not supplied',
      positioning: 'Interior back neck & left side seam',
      applicationMethod: 'Single-needle stitch (TBD)',
    },
    productionDetails: {
      sampleStatus: 'Proto Sample Development',
      fabricInspectionNotes: 'Inspect fabric weight, shade continuity, and surface defects prior to cutting.',
      relaxationRequirement: 'Relax fabric tension-free prior to marker cutting (confirm exact hours).',
      cuttingNotes: 'Follow directional grainline specified in style brief.',
      stripeOrPatternMatching: 'Align stripes/patterns symmetrically across seams if applicable.',
      printEmbroideryNotes: input.printEmbroiderySpec?.trim() || 'Approve strike-off prior to bulk.',
      sewingSequence: [
        {
          opNo: 'OP-10',
          description: 'Prepare collar, placket & small parts',
          component: 'Trims / Collar',
          machineType: 'SNLS / Overlock [REQUIRES TECHNICAL CONFIRMATION]',
          attachmentFolder: 'Confirm folder spec',
          stitchType: 'ISO 301 / 514 [TO BE CONFIRMED]',
          qualityCheckpoint: 'Symmetric seam alignment',
          remarks: 'Confirm interlining weight',
          requiresConfirmation: true,
        },
        {
          opNo: 'OP-20',
          description: 'Join shoulders, set sleeves, close side seams & hem',
          component: 'Main Body',
          machineType: '4-Thread Overlock + Coverstitch [REQUIRES TECHNICAL CONFIRMATION]',
          attachmentFolder: '-',
          stitchType: 'ISO 514 / 406 [TO BE CONFIRMED]',
          qualityCheckpoint: 'Match seams & check garment measurements',
          remarks: '-',
          requiresConfirmation: true,
        },
      ],
      packingNotes: 'TBD / TO BE CONFIRMED',
      productionRisks: [
        'Confirm missing measurements, tolerances, and lab dips before bulk cutting.',
      ],
      approvals: {
        Design: 'Pending',
        Fabric: 'To Be Confirmed',
        Colour: 'To Be Confirmed',
        Print: 'Pending',
        Embroidery: 'To Be Confirmed',
        Fit: 'Pending',
        Measurements: 'To Be Confirmed',
        Construction: 'Pending',
        'Final sample': 'Pending',
        'Bulk production authorization': 'Pending',
      },
    },
  };
}

export function createManualProject(params: {
  name: string;
  collectionName: string;
  season: string;
  initialStyle: NewStyleInput;
}): ActiveProject {
  const style = createGarmentStyle(params.initialStyle);
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: params.name.trim() || 'Untitled Fashion Project',
    collectionName: params.collectionName.trim() || 'Core Collection',
    season: params.season.trim() || 'TBD',
    revision: 'Rev 1.0',
    uploadedAt: today,
    updatedAt: new Date().toISOString(),
    sourceFiles: [
      {
        id: `manual_${Date.now()}`,
        name: 'Studio Manual Brief',
        mimeType: 'application/json',
        sizeBytes: 0,
        parseStatus: 'Analyzed',
        summary: `Created directly in Project Studio with style ${style.styleCode}.`,
      },
    ],
    styles: [style],
  };
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}
