import { auth0Scheme, devToken, getAuth0Config } from '@/config';

export interface TokenSource {
  /** Whether a login is stored. Must work offline. */
  isSignedIn(): Promise<boolean>;
  /** Resolves to the user's subject, or null when they back out. */
  signIn(): Promise<string | null>;
  signOut(): Promise<void>;
  /** A valid access token, or null when the user has to sign in again. */
  getToken(): Promise<string | null>;
}

/** Only used to tell users apart on this phone. The API does the real token validation. */
function readSubject(idToken: string): string {
  const payload = idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  return (JSON.parse(atob(payload)) as { sub: string }).sub;
}

function createAuth0Source(): TokenSource {
  const { domain, clientId, audience } = getAuth0Config();
  // Loaded on demand because its native code is missing in Expo Go, where the development token is used.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { default: Auth0 } = require('react-native-auth0') as typeof import('react-native-auth0');
  // Tokens are kept in the iOS Keychain or encrypted with the Android Keystore.
  const auth0 = new Auth0({ domain, clientId });
  const signInAgain = ['INVALID_CREDENTIALS', 'NO_CREDENTIALS', 'NO_REFRESH_TOKEN', 'SESSION_EXPIRED'];

  return {
    isSignedIn: () => auth0.credentialsManager.hasValidCredentials(),
    async signIn() {
      try {
        const credentials = await auth0.webAuth.authorize(
          { audience, scope: 'openid profile email offline_access' },
          { customScheme: auth0Scheme },
        );
        await auth0.credentialsManager.saveCredentials(credentials);
        return readSubject(credentials.idToken);
      } catch (error) {
        if ((error as { type?: string }).type === 'USER_CANCELLED') {
          return null;
        }
        throw error;
      }
    },
    async signOut() {
      await auth0.credentialsManager.clearCredentials();
      // Also ends the browser session. Being offline or cancelling must not block signing out here.
      await auth0.webAuth.clearSession({}, { customScheme: auth0Scheme }).catch(() => undefined);
    },
    async getToken() {
      try {
        return (await auth0.credentialsManager.getCredentials()).accessToken;
      } catch (error) {
        if (signInAgain.includes((error as { type?: string }).type ?? '')) {
          return null;
        }
        throw error;
      }
    },
  };
}

function createDevSource(token: string): TokenSource {
  let signedIn = true;
  return {
    isSignedIn: async () => signedIn,
    signIn: async () => {
      signedIn = true;
      return 'development';
    },
    signOut: async () => {
      signedIn = false;
    },
    getToken: async () => (signedIn ? token : null),
  };
}

export const tokenSource = devToken ? createDevSource(devToken) : createAuth0Source();
