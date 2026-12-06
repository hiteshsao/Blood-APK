/**
 * City Directory (Raigarh) + "Launch your business". Importing this file once (App.js) plugs it into the app:
 *   - a Home section (only when features.directory is ON)
 *   - the Services bottom tab
 *   - Directory, ListingDetail, Business (status + owner dashboard) and BusinessForm stack screens
 */
import { registerHomeSection } from '../../config/homeSections';
import { registerStackScreen } from '../../navigation/stackRegistry';
import { registerTabScreen } from '../../navigation/tabRegistry';
import HomeDirectorySection from './HomeDirectorySection';
import DirectoryScreen from './DirectoryScreen';
import ListingDetailScreen from './ListingDetailScreen';
import BusinessScreen from './BusinessScreen';
import BusinessFormScreen from './BusinessFormScreen';
import EnquiryScreen from './EnquiryScreen';
import SavedListingsScreen from './SavedListingsScreen';
import LeadsScreen from './LeadsScreen';

registerHomeSection({ id: 'directory', featureKey: 'directory', order: 20, Component: HomeDirectorySection });
registerStackScreen('Directory', DirectoryScreen);
registerTabScreen('Services', DirectoryScreen); // bottom tab
registerStackScreen('ListingDetail', ListingDetailScreen);
registerStackScreen('Business', BusinessScreen);
registerStackScreen('BusinessForm', BusinessFormScreen);
registerStackScreen('Enquiry', EnquiryScreen);
registerStackScreen('SavedListings', SavedListingsScreen);
registerStackScreen('Leads', LeadsScreen);
