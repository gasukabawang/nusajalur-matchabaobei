import { ImageSourcePropType, Platform } from 'react-native';
import { currentApiUrl } from '../api/client';

// Every photo in the app is on Wikimedia Commons, which answers 403 to Android's default
// "okhttp" User-Agent, and Expo Go's Android image loader does not let us change it.
// So on Android, photos come through our own backend (/media/wikimedia/...), which fetches
// them with a proper User-Agent. iOS and the web load them from Wikimedia directly.
const WIKIMEDIA = 'https://upload.wikimedia.org/';
const USER_AGENT = 'NusaJalur/1.0 (student project; https://matchabaobei.stei.fun)';

/** Image source for a remote photo. */
export function remoteImage(uri: string): ImageSourcePropType {
  if (Platform.OS === 'android' && uri.startsWith(WIKIMEDIA)) {
    return { uri: `${currentApiUrl()}/media/wikimedia/${uri.slice(WIKIMEDIA.length)}` };
  }
  return Platform.OS === 'web' ? { uri } : { uri, headers: { 'User-Agent': USER_AGENT } };
}
