import { apiBaseUrl, apiUrl } from '../api';

describe('apiBaseUrl', () => {
  it('uses the configured URL without trailing slashes', () => {
    expect(apiBaseUrl('https://guaca.laravel.cloud/')).toBe('https://guaca.laravel.cloud');
  });

  it('falls back to the local API when nothing is configured', () => {
    expect(apiBaseUrl(undefined)).toBe('http://127.0.0.1:8000');
    expect(apiBaseUrl('  ')).toBe('http://127.0.0.1:8000');
  });
});

describe('apiUrl', () => {
  it('builds versioned endpoint URLs', () => {
    expect(apiUrl('health', 'https://api.example.com')).toBe('https://api.example.com/api/v1/health');
    expect(apiUrl('/sync/pull', 'https://api.example.com')).toBe(
      'https://api.example.com/api/v1/sync/pull',
    );
  });
});
