/**
 * Phase 3 - City Directory (Raigarh). Importing this file once (App.js) plugs it into the app:
 *   - a Home section (only when features.directory is ON), placed after Blood help and Services
 *   - the Directory stack screen
 */
import { registerHomeSection } from '../../config/homeSections';
import { registerStackScreen } from '../../navigation/stackRegistry';
import HomeDirectorySection from './HomeDirectorySection';
import DirectoryScreen from './DirectoryScreen';

registerHomeSection({ id: 'directory', featureKey: 'directory', order: 20, Component: HomeDirectorySection });
registerStackScreen('Directory', DirectoryScreen);
