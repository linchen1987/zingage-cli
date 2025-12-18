import { EMRHandler } from '../types.js';
import { WellSkyClient } from './wellsky.js';

export function createEMRHandler(type: string = 'wellsky', cookies?: string): EMRHandler {
    switch (type.toLowerCase()) {
        case 'wellsky':
            return new WellSkyClient(cookies);
        default:
            throw new Error(`Unsupported EMR type: ${type}`);
    }
}
