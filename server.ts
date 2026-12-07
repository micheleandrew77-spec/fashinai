import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured. Check the Settings > Secrets panel.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeSvgMarkup(rawSvg: string): string {
  let svg = rawSvg.trim();
  const startIdx = svg.indexOf('<svg');
  const endIdx = svg.lastIndexOf('</svg>');
  if (startIdx === -1 || endIdx === -1) {
    return '';
  }
  svg = svg.slice(startIdx, endIdx + 6);
  // Strip unsafe tags and attributes
  svg = svg
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/data:text\/html/gi, '');
  if (!svg.includes('xmlns="http://www.w3.org/2000/svg"')) {
    svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return svg;
}

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractXmlText(xml: string): string {
  const matches = xml.match(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g) ?? [];
  return matches
    .map((tag) => decodeXmlEntities(tag.replace(/<[^>]+>/g, '')))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024,
    files: 15,
  },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, model: 'gemini-4-hydrogen' });
  });

  // 1. Parse uploaded project files (PPTX, PDF, DOCX, XLSX/CSV, TXT, Images, Videos)
  app.post('/api/projects/parse', upload.array('files', 15), async (req: Request, res: Response) => {
    try {
      const files = (req.files as Express.Multer.File[]) ?? [];
      const writtenInstructions = String(req.body.writtenInstructions ?? '').trim();
      const projectNameInput = String(req.body.projectName ?? '').trim();
      const collectionInput = String(req.body.collectionName ?? '').trim();
      const seasonInput = String(req.body.season ?? '').trim();

      if (files.length === 0 && !writtenInstructions) {
        res.status(400).json({ error: 'Upload at least one project file or enter written instructions.' });
        return;
      }

      const sourceFilesReport: Array<{
        id: string;
        name: string;
        mimeType: string;
        sizeBytes: number;
        parseStatus: 'Analyzed' | 'Partial' | 'Unsupported / Missing';
        summary: string;
      }> = [];

      const extractedTexts: string[] = [];
      const extractedImages: Array<{ id: string; name: string; dataUrl: string; sourcePage: string }> = [];
      const geminiParts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      > = [];

      if (writtenInstructions) {
        extractedTexts.push(`=== EXPLICIT WRITTEN INSTRUCTIONS ===\n${writtenInstructions}`);
      }

      for (const file of files) {
        const ext = path.extname(file.originalname).toLowerCase();
        const fileId = `file_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

        try {
          if (['.png', '.jpg', '.jpeg', '.webp'].includes(ext) || file.mimetype.startsWith('image/')) {
            const mime = file.mimetype || (ext === '.png' ? 'image/png' : 'image/jpeg');
            const b64 = file.buffer.toString('base64');
            const imgIndex = extractedImages.length;
            extractedImages.push({
              id: `img_${imgIndex}_${fileId}`,
              name: file.originalname,
              dataUrl: `data:${mime};base64,${b64}`,
              sourcePage: file.originalname,
            });
            geminiParts.push({
              text: `Reference Image #${imgIndex} (filename: ${file.originalname}):`,
            });
            geminiParts.push({
              inlineData: { mimeType: mime, data: b64 },
            });
            sourceFilesReport.push({
              id: fileId,
              name: file.originalname,
              mimeType: mime,
              sizeBytes: file.size,
              parseStatus: 'Analyzed',
              summary: `Garment/artwork reference image #${imgIndex} loaded for multimodal analysis.`,
            });
          } else if (ext === '.pdf' || file.mimetype === 'application/pdf') {
            if (file.size > 18 * 1024 * 1024) {
              sourceFilesReport.push({
                id: fileId,
                name: file.originalname,
                mimeType: file.mimetype,
                sizeBytes: file.size,
                parseStatus: 'Unsupported / Missing',
                summary: 'PDF exceeds 18MB inline multimodal limit. Split document or upload key pages.',
              });
            } else {
              const b64 = file.buffer.toString('base64');
              geminiParts.push({
                text: `Uploaded PDF Document (${file.originalname}):`,
              });
              geminiParts.push({
                inlineData: { mimeType: 'application/pdf', data: b64 },
              });
              sourceFilesReport.push({
                id: fileId,
                name: file.originalname,
                mimeType: 'application/pdf',
                sizeBytes: file.size,
                parseStatus: 'Analyzed',
                summary: 'PDF document queued for full page text and visual garment extraction.',
              });
            }
          } else if (ext === '.pptx') {
            const zip = await JSZip.loadAsync(file.buffer);
            const slideKeys = Object.keys(zip.files)
              .filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k))
              .sort((a, b) => {
                const na = Number(a.match(/slide(\d+)\.xml/)?.[1] ?? 0);
                const nb = Number(b.match(/slide(\d+)\.xml/)?.[1] ?? 0);
                return na - nb;
              });

            const slideTexts: string[] = [];
            for (const key of slideKeys) {
              const xml = await zip.files[key].async('text');
              const txt = extractXmlText(xml);
              const slideNum = key.match(/slide(\d+)\.xml/)?.[1] ?? '?';
              if (txt) {
                slideTexts.push(`Slide ${slideNum}: ${txt}`);
              }
            }

            const mediaKeys = Object.keys(zip.files)
              .filter((k) => /^ppt\/media\/.*\.(png|jpg|jpeg|webp)$/i.test(k))
              .slice(0, 12);
            for (const mKey of mediaKeys) {
              const buf = await zip.files[mKey].async('nodebuffer');
              const mExt = path.extname(mKey).toLowerCase();
              const mime = mExt === '.png' ? 'image/png' : mExt === '.webp' ? 'image/webp' : 'image/jpeg';
              const b64 = buf.toString('base64');
              const imgIndex = extractedImages.length;
              extractedImages.push({
                id: `img_${imgIndex}_${fileId}`,
                name: `${file.originalname} :: ${path.basename(mKey)}`,
                dataUrl: `data:${mime};base64,${b64}`,
                sourcePage: file.originalname,
              });
              geminiParts.push({
                text: `Embedded PPTX Reference Image #${imgIndex} from ${file.originalname} (${path.basename(mKey)}):`,
              });
              geminiParts.push({
                inlineData: { mimeType: mime, data: b64 },
              });
            }

            extractedTexts.push(`=== POWERPOINT (${file.originalname}) ===\n${slideTexts.join('\n')}`);
            sourceFilesReport.push({
              id: fileId,
              name: file.originalname,
              mimeType: file.mimetype || 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
              sizeBytes: file.size,
              parseStatus: slideTexts.length > 0 || mediaKeys.length > 0 ? 'Analyzed' : 'Partial',
              summary: `Extracted ${slideKeys.length} slides and ${mediaKeys.length} embedded images.`,
            });
          } else if (ext === '.docx') {
            const result = await mammoth.extractRawText({ buffer: file.buffer });
            const zip = await JSZip.loadAsync(file.buffer);
            const mediaKeys = Object.keys(zip.files)
              .filter((k) => /^word\/media\/.*\.(png|jpg|jpeg|webp)$/i.test(k))
              .slice(0, 8);
            for (const mKey of mediaKeys) {
              const buf = await zip.files[mKey].async('nodebuffer');
              const mExt = path.extname(mKey).toLowerCase();
              const mime = mExt === '.png' ? 'image/png' : mExt === '.webp' ? 'image/webp' : 'image/jpeg';
              const b64 = buf.toString('base64');
              const imgIndex = extractedImages.length;
              extractedImages.push({
                id: `img_${imgIndex}_${fileId}`,
                name: `${file.originalname} :: ${path.basename(mKey)}`,
                dataUrl: `data:${mime};base64,${b64}`,
                sourcePage: file.originalname,
              });
              geminiParts.push({
                text: `Embedded DOCX Reference Image #${imgIndex} from ${file.originalname}:`,
              });
              geminiParts.push({
                inlineData: { mimeType: mime, data: b64 },
              });
            }
            extractedTexts.push(`=== WORD DOCUMENT (${file.originalname}) ===\n${result.value}`);
            sourceFilesReport.push({
              id: fileId,
              name: file.originalname,
              mimeType: file.mimetype,
              sizeBytes: file.size,
              parseStatus: 'Analyzed',
              summary: `Extracted text (${result.value.length} chars) and ${mediaKeys.length} embedded images.`,
            });
          } else if (['.xlsx', '.xls', '.csv'].includes(ext)) {
            const wb = XLSX.read(file.buffer, { type: 'buffer' });
            const sheetDump: string[] = [];
            for (const sheetName of wb.SheetNames.slice(0, 8)) {
              const csv = XLSX.utils.sheet_to_csv(wb.Sheets[sheetName]);
              sheetDump.push(`--- Sheet: ${sheetName} ---\n${csv}`);
            }
            extractedTexts.push(`=== SPREADSHEET (${file.originalname}) ===\n${sheetDump.join('\n')}`);
            sourceFilesReport.push({
              id: fileId,
              name: file.originalname,
              mimeType: file.mimetype,
              sizeBytes: file.size,
              parseStatus: 'Analyzed',
              summary: `Parsed ${wb.SheetNames.length} worksheet(s): ${wb.SheetNames.join(', ')}.`,
            });
          } else if (['.txt', '.md', '.json', '.rtf'].includes(ext) || file.mimetype.startsWith('text/')) {
            const txt = file.buffer.toString('utf-8');
            extractedTexts.push(`=== TEXT FILE (${file.originalname}) ===\n${txt}`);
            sourceFilesReport.push({
              id: fileId,
              name: file.originalname,
              mimeType: file.mimetype || 'text/plain',
              sizeBytes: file.size,
              parseStatus: 'Analyzed',
              summary: `Loaded ${txt.length} characters of text instructions.`,
            });
          } else if (['.mp4', '.mov', '.webm'].includes(ext) || file.mimetype.startsWith('video/')) {
            sourceFilesReport.push({
              id: fileId,
              name: file.originalname,
              mimeType: file.mimetype,
              sizeBytes: file.size,
              parseStatus: 'Unsupported / Missing',
              summary:
                'Video reference uploaded, but server inline video frame extraction is not supported in this preview environment. Please provide key still frames or written movement notes.',
            });
          } else {
            sourceFilesReport.push({
              id: fileId,
              name: file.originalname,
              mimeType: file.mimetype || 'application/octet-stream',
              sizeBytes: file.size,
              parseStatus: 'Unsupported / Missing',
              summary: `File format "${ext || file.mimetype}" could not be parsed automatically.`,
            });
          }
        } catch (err) {
          sourceFilesReport.push({
            id: fileId,
            name: file.originalname,
            mimeType: file.mimetype || 'application/octet-stream',
            sizeBytes: file.size,
            parseStatus: 'Unsupported / Missing',
            summary: `Failed to parse file: ${err instanceof Error ? err.message : 'Unknown error'}`,
          });
        }
      }

      const ai = getAiClient();

      const promptText = `You are Fashion Flow AI, an expert fashion technical designer and apparel production technologist.
Analyze ALL uploaded project documents, spreadsheets, slides, written instructions, and numbered reference images below.

STRICT ACCURACY & GROUNDING RULES:
1. The original uploaded project is the primary design authority. Never invent unrelated garments.
2. Never invent garment measurements, tolerances, fabric consumption, stitch density, button dimensions, Pantone codes, or supplier details if not explicitly present in the source. Use "TBD / TO BE CONFIRMED" for any missing technical data.
3. If written instructions conflict with details visible in an uploaded reference image, record the conflict explicitly in the style's "conflicts" array so the user can review it.
4. For every style found, associate the matching Reference Image index(es) (0-based from the provided images list) if applicable, or leave empty if no image matches that style.
5. For colours without supplied Pantone/reference codes, provide a clear visual estimate hex code and mark isVisualEstimate = true.

Project metadata provided by user:
- Project Name: ${projectNameInput || 'Derive from documents'}
- Collection: ${collectionInput || 'Derive from documents'}
- Season: ${seasonInput || 'TBD'}

Extracted Project Text Content:
${extractedTexts.join('\n\n').slice(0, 45000)}
`;

      geminiParts.unshift({ text: promptText });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts: geminiParts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              projectName: { type: Type.STRING },
              collectionName: { type: Type.STRING },
              season: { type: Type.STRING },
              styles: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    styleCode: { type: Type.STRING },
                    styleName: { type: Type.STRING },
                    garmentCategory: { type: Type.STRING },
                    silhouetteType: {
                      type: Type.STRING,
                      description: 'One of: polo, hoodie, overshirt, tee, trouser, dress, jacket',
                    },
                    sourcePageOrSlide: { type: Type.STRING },
                    matchedImageIndices: {
                      type: Type.ARRAY,
                      items: { type: Type.INTEGER },
                    },
                    writtenInstructions: { type: Type.STRING },
                    fabricComposition: { type: Type.STRING },
                    fabricConstructionGsm: { type: Type.STRING },
                    mainBodyColour: { type: Type.STRING },
                    mainBodyHex: { type: Type.STRING },
                    contrastColours: { type: Type.STRING },
                    contrastHex: { type: Type.STRING },
                    collarCuffSpec: { type: Type.STRING },
                    placketButtonSpec: { type: Type.STRING },
                    printEmbroiderySpec: { type: Type.STRING },
                    exactArtworkText: { type: Type.STRING },
                    neckTapeInternalSpec: { type: Type.STRING },
                    specialConstruction: { type: Type.STRING },
                    quantity: { type: Type.STRING },
                    referenceIdentifiers: { type: Type.STRING },
                    conflicts: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          field: { type: Type.STRING },
                          writtenInstruction: { type: Type.STRING },
                          visualReferenceDetail: { type: Type.STRING },
                        },
                      },
                    },
                    missingInformation: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    cuttingNotes: { type: Type.STRING },
                    stripeOrPatternMatching: { type: Type.STRING },
                    colourways: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          name: { type: Type.STRING },
                          code: { type: Type.STRING },
                          mainBodyColour: { type: Type.STRING },
                          mainBodyHex: { type: Type.STRING },
                          contrastColour: { type: Type.STRING },
                          contrastHex: { type: Type.STRING },
                          collarColour: { type: Type.STRING },
                          cuffColour: { type: Type.STRING },
                          placketColour: { type: Type.STRING },
                          stitchingColour: { type: Type.STRING },
                          printColours: { type: Type.STRING },
                          isVisualEstimate: { type: Type.BOOLEAN },
                        },
                      },
                    },
                    suppliedMeasurements: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          pomCode: { type: Type.STRING },
                          location: { type: Type.STRING },
                          sampleMeasurement: { type: Type.STRING },
                          tolerance: { type: Type.STRING },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse(response.text ?? '{}');
      res.json({
        projectName: parsed.projectName || projectNameInput || 'Uploaded Fashion Project',
        collectionName: parsed.collectionName || collectionInput || 'Collection Capsule',
        season: parsed.season || seasonInput || 'TBD',
        sourceFiles: sourceFilesReport,
        extractedImages,
        styles: parsed.styles ?? [],
      });
    } catch (err) {
      console.error('Error parsing project:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to analyze uploaded project files.',
      });
    }
  });

  // 2. Stage B: Construct & validate generation prompt against source authority
  app.post('/api/generate/prompt', async (req: Request, res: Response) => {
    try {
      const { style, customPrompt, outputType, visualDirection, viewAngle, colourway } = req.body;
      if (!style) {
        res.status(400).json({ error: 'Selected style is required.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `You are Fashion Flow AI Stage B Prompt Architect.
Combine the user's custom prompt with the selected style's mandatory source specifications following strict priority:
1. Explicit user instructions for the selected style (provided below)
2. Specific written instructions in the original project
3. Original garment reference visual details
4. Associated colour & technical specs

Check if the user's custom prompt conflicts with mandatory garment specifications (e.g. changing collar type, button count, fabric direction, colour placement, or exact artwork wording). Do NOT silently overwrite mandatory garment specs unless the user explicitly requested an override — flag any detected conflict.

STYLE SOURCE DATA:
- Style Code: ${style.styleCode} (${style.styleName})
- Category: ${style.garmentCategory}
- Source Reference: ${style.sourcePageOrSlide}
- Written Instructions: ${style.writtenInstructions}
- Fabric & GSM: ${style.fabricComposition} · ${style.fabricConstructionGsm}
- Body Colour: ${colourway?.mainBodyColour ?? style.mainBodyColour} (${colourway?.mainBodyHex ?? style.mainBodyHex})
- Contrast Colour: ${colourway?.contrastColour ?? style.contrastColours} (${colourway?.contrastHex ?? style.contrastHex})
- Collar & Cuff: ${style.collarCuffSpec}
- Placket & Buttons: ${style.placketButtonSpec}
- Print & Embroidery: ${style.printEmbroiderySpec}
- Exact Artwork Text: ${style.exactArtworkText || 'None supplied'}
- Neck Tape & Internal: ${style.neckTapeInternalSpec}
- Special Construction: ${style.specialConstruction}

USER CONFIGURATION:
- Output Category: ${outputType}
- Visual Direction: ${visualDirection}
- Desired Camera / View Angle: ${viewAngle}
- Selected Colourway: ${colourway?.name ?? style.mainBodyColour}
- Custom Design Prompt: ${customPrompt || 'Faithful studio execution preserving all source details.'}
`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              finalPrompt: { type: Type.STRING },
              conflictsDetected: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              preservationNotes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
          },
        },
      });

      const data = JSON.parse(response.text ?? '{}');
      res.json(data);
    } catch (err) {
      console.error('Error building prompt:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to build structured prompt.',
      });
    }
  });

  // 3. Stage C / Stage E / Batch / Modify Artwork Generation (via gemini-4-hydrogen SVG CAD + Studio Illustration engine)
  app.post('/api/generate/artwork', async (req: Request, res: Response) => {
    try {
      const {
        style,
        finalPrompt,
        outputType,
        visualDirection,
        viewAngle,
        colourway,
        aspectRatio = '4x5',
        variationNumber,
        mode = 'concepts',
        selectedConceptDirection,
        modificationInstruction,
        referenceImageDataUrl,
      } = req.body;

      if (!style) {
        res.status(400).json({ error: 'Style object is required.' });
        return;
      }

      const ratioDims: Record<string, { w: number; h: number }> = {
        '16x9': { w: 1600, h: 900 },
        '9x16': { w: 900, h: 1600 },
        '4x4': { w: 1200, h: 1200 },
        '1x1': { w: 1000, h: 1000 },
        '11x8': { w: 1100, h: 800 },
        '4x5': { w: 800, h: 1000 },
      };
      const dims = ratioDims[String(aspectRatio)] || { w: 800, h: 1000 };

      const ai = getAiClient();
      const bodyHex = colourway?.mainBodyHex || style.mainBodyHex || '#1E293B';
      const contrastHex = colourway?.contrastHex || style.contrastHex || '#F3EFE6';
      const collarCol = colourway?.collarColour || style.mainBodyColour;
      const cwName = colourway?.name || style.mainBodyColour;

      const count = mode === 'concepts' ? 3 : 1;

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (referenceImageDataUrl) {
        const parsedImg = parseDataUrl(referenceImageDataUrl);
        if (parsedImg) {
          parts.push({ text: 'ORIGINAL GARMENT REFERENCE IMAGE (Preserve silhouette, proportions, stripes, collar, placket, buttons, pockets):' });
          parts.push({ inlineData: parsedImg });
        }
      }

      const instructionText = `You are Fashion Flow AI — Master Apparel CAD Illustrator, Graphic Designer, and 3D Garment Vector Visualization Artist.

Generate ${count} production-accurate SVG artwork(s) (each with exact viewBox="0 0 ${dims.w} ${dims.h}") for:
- Style Code: ${style.styleCode} (${style.styleName})
- Silhouette Type: ${style.silhouetteType}
- Category: ${style.garmentCategory}
- Output Type: ${outputType}
- Target Aspect Ratio: ${aspectRatio} (${dims.w}×${dims.h} canvas)
- View Angle: ${viewAngle}${variationNumber ? ` · Batch Variation #${variationNumber}` : ''}
- Visual Direction: ${mode === 'concepts' ? 'Produce 3 distinct fashion directions tailored to this garment (e.g. Premium Minimal Fashion, Heritage-Inspired Apparel, Contemporary Sportswear, Luxury Casualwear, Technical Performance Apparel)' : selectedConceptDirection || visualDirection}
- Colourway: ${cwName} | Main Body Hex: ${bodyHex} | Contrast Hex: ${contrastHex} | Collar: ${collarCol}
- Collar & Cuff Spec: ${style.collarCuffSpec}
- Placket & Button Spec: ${style.placketButtonSpec}
- Fabric & GSM: ${style.fabricComposition} (${style.fabricConstructionGsm})
- Print / Embroidery Spec: ${style.printEmbroiderySpec}
- Exact Artwork Text (MUST preserve spelling/capitalization if supplied, NEVER invent random brand names or logos!): ${style.exactArtworkText || 'NONE'}
- Special Construction: ${style.specialConstruction}
- Prompt Guidance: ${finalPrompt}
${modificationInstruction ? `- USER MODIFICATION REQUEST: ${modificationInstruction}` : ''}

REQUIREMENTS FOR SVG ARTWORK QUALITY:
1. Every SVG MUST be a complete, valid, standalone <svg viewBox="0 0 ${dims.w} ${dims.h}" xmlns="http://www.w3.org/2000/svg">...</svg> with rich architectural detail, clean layered <defs> (linearGradient/radialGradient fabric shading, subtle textile weave/pique/fleece pattern fills, drop-shadow filters), realistic garment proportions centered cleanly in the ${dims.w}x${dims.h} frame (for wide 16:9 / 11:8 formats, compose cleanly with balanced side callout margins or dual front+back / detail layout; for tall 9:16 formats, compose full-length vertical studio presentation; for 4:4 / 1:1 formats, center square hero framing), and zero overlapping garbage text.
2. Match the exact OUTPUT TYPE:
   - If "Technical Flats": Render crisp black-and-white / subtle cool-gray technical line-drawing flat (white/off-white engineering sheet background #FAFAFA with faint 20px grid, crisp 2px outer contour strokes, 1px dashed topstitching lines, exact button circles, collar/cuff rib hatching, callout leader lines with labels like "3-BTN PLACKET", "FLAT-KNIT RIB COLLAR", "TWIN-NEEDLE HEM", and front/back view layout if requested). Do NOT render artistic photo shading on Technical Flats.
   - If "Fashion Graphics & Print Artwork" or "Seamless Repeat Artwork": Deliver the isolated graphic artwork / repeat pattern tile cleanly separated from any garment body mockup, with registration marks, colour swatch bars at bottom (${bodyHex}, ${contrastHex}), placement dimensions note, and exact spelled text if provided.
   - If "Realistic 3D Garment Render" or "Colourway Development" or "Detail Visualization": Render a studio-lit 3D shaded garment illustration on a clean architectural backdrop tailored to the Visual Direction, using realistic multi-stop fabric gradients, shadow folds, seam stitching, rib texture lines on collar/cuffs, exact vertical/horizontal stripes if specified (e.g. vertical auto-stripe!), exact button count on placket, and crisp pocket/hood/hem construction.
3. Include a clean small corner title block inside the SVG only if appropriate for Technical Flats or Artwork sheets; keep Realistic 3D Garment Renders clean and gallery-ready.
4. NEVER invent brand logos, trademarks, or unrequested text.
5. Also provide structured artwork metadata and a 15-point QC check summary verifying consistency against the source instructions.`;

      parts.push({ text: instructionText });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              concepts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    visualDirection: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                    svgMarkup: { type: Type.STRING },
                    artworkMeta: {
                      type: Type.OBJECT,
                      properties: {
                        artworkName: { type: Type.STRING },
                        placement: { type: Type.STRING },
                        method: { type: Type.STRING },
                        colourPalette: { type: Type.ARRAY, items: { type: Type.STRING } },
                        repeatStatus: { type: Type.STRING },
                        dimensions: { type: Type.STRING },
                        productionNotes: { type: Type.STRING },
                      },
                    },
                    qcSummary: {
                      type: Type.OBJECT,
                      properties: {
                        passedChecks: { type: Type.ARRAY, items: { type: Type.STRING } },
                        flaggedWarnings: { type: Type.ARRAY, items: { type: Type.STRING } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse(response.text ?? '{}');
      const cleanedConcepts = (parsed.concepts ?? []).map((c: Record<string, unknown>) => ({
        ...c,
        svgMarkup: sanitizeSvgMarkup(String(c.svgMarkup ?? '')),
      }));

      res.json({ concepts: cleanedConcepts, model: 'gemini-4-hydrogen' });
    } catch (err) {
      console.error('Error generating artwork:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate artwork concepts.',
      });
    }
  });

  // 4. QC Consistency Audit against original source instructions
  app.post('/api/qc/audit', async (req: Request, res: Response) => {
    try {
      const { style, assetPrompt, assetDescription, referenceImageDataUrl } = req.body;
      if (!style) {
        res.status(400).json({ error: 'Style is required for QC audit.' });
        return;
      }
      const ai = getAiClient();
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (referenceImageDataUrl) {
        const parsedImg = parseDataUrl(referenceImageDataUrl);
        if (parsedImg) {
          parts.push({ inlineData: parsedImg });
        }
      }
      parts.push({
        text: `Perform a strict 15-point apparel design consistency and QC audit for style ${style.styleCode} (${style.styleName}).
Compare the generated design direction ("${assetPrompt}", "${assetDescription || ''}") against the mandatory original source specifications:
- Category: ${style.garmentCategory}
- Written Instructions: ${style.writtenInstructions}
- Fabric & GSM: ${style.fabricComposition} ${style.fabricConstructionGsm}
- Main & Contrast Colours: ${style.mainBodyColour} / ${style.contrastColours}
- Collar & Cuff: ${style.collarCuffSpec}
- Placket & Buttons: ${style.placketButtonSpec}
- Print & Embroidery: ${style.printEmbroiderySpec}
- Neck Tape: ${style.neckTapeInternalSpec}
- Special Construction: ${style.specialConstruction}

Evaluate ALL 15 checkpoints:
1. Garment silhouette
2. Garment category
3. Collar and cuff
4. Placket and button configuration
5. Number and placement of buttons
6. Fabric appearance
7. Body and contrast colours
8. Stripe direction and placement
9. Print artwork
10. Embroidery design
11. Neck tape
12. Logo treatment
13. Sleeve and hem details
14. Front and back relationship
15. Colourway consistency

Mark each status strictly as "Verified", "Pending Review", or "Revision Required" with a concise technical note.`,
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              checks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.INTEGER },
                    criterion: { type: Type.STRING },
                    status: { type: Type.STRING },
                    note: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const data = JSON.parse(response.text ?? '{}');
      res.json(data);
    } catch (err) {
      console.error('Error running QC audit:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to run QC audit.',
      });
    }
  });

  // Vite middleware in dev, static dist in prod
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Fashion Flow AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
