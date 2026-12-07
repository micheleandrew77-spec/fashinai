export function buildSingleGenerationCommand(styleCode: string): string {
  return `Generate a concept and final garment artwork for ${styleCode}. Follow the active project source slide, written specifications and matching reference images. Create concept alternatives, allow me to select one, then generate the final approved-direction render, graphics and technical flats. Prepare its Tech Pack PDF and separate Technical Production Details workbook.`;
}

export const BATCH_GENERATION_COMMAND =
  "Generate the complete selected style batch using the active project's individual source references and specifications. Apply the shared prompt while preserving each style's unique garment construction, artwork, colourways and details. Save every successful image to Asset Library, then prepare a separate Tech Pack PDF and Technical Production Details workbook for each selected style.";

export const DELIVERABLE_SPECS = [
  {
    title: 'Visual Artwork Package',
    summary: '3D front/back renders, graphic artwork, repeat patterns, colourways and technical flats.',
  },
  {
    title: 'Tech Pack PDF',
    summary: '10-page visual garment specification, technical drawings, BOM, colourways, construction and measurement tables.',
  },
  {
    title: 'Technical Production Details.xlsx',
    summary: 'Fabric preparation, cutting, print and embroidery, sewing operation breakdown, finishing and QC process.',
  },
  {
    title: 'Complete Style Package (.ZIP)',
    summary: 'All approved artwork, documentation, versions and source references organized by category and style code.',
  },
];
