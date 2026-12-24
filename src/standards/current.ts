import file from './current.json';
import { loadStandards, type StandardsFile } from './standards';

/** The published standards. To change them, replace current.json (see SCORING_UPDATES.md). */
export const CURRENT = loadStandards(file as unknown as StandardsFile);
