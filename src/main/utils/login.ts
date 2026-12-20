export const ARL_COOKIE_NAME = 'arl';
export const ARL_DOMAIN = '.deezer.com';
// Newer Deezer auth (e.g. Family accounts) issues JWT cookies instead of ARL
export const AUTH_COOKIE_NAMES: ReadonlyArray<string> = [
  ARL_COOKIE_NAME,
  'jwt',
  'jwt-Deezer',
  'refresh-token',
  'refresh-token-Deezer',
];
export const PROFILE_COOKIE_NAMES: ReadonlyArray<string> = [
  'account_id',
  'familyUserId',
];
export const DEEZER_PROTOCOL_SCHEME = 'deezer';
export const DEEZER_LOGIN_PROTOCOL = `${DEEZER_PROTOCOL_SCHEME}://`;
export const DEEZER_PROTOCOL_URI_LOGIN = `${DEEZER_LOGIN_PROTOCOL}autolog/`;
export const DEEZER_LOGIN_URL = 'https://account.deezer.com/en/login';
