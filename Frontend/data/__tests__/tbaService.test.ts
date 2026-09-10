/// <reference types="jest" />

const originalApiKey = process.env.EXPO_PUBLIC_TBA_API_KEY;
const originalFetch = globalThis.fetch;

async function loadService(apiKey: string | null = 'test-api-key') {
  jest.resetModules();

  if (apiKey === null) {
    delete process.env.EXPO_PUBLIC_TBA_API_KEY;
  } else {
    process.env.EXPO_PUBLIC_TBA_API_KEY = apiKey;
  }

  return (await import('../tbaService')).tbaService;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalApiKey === undefined) {
    delete process.env.EXPO_PUBLIC_TBA_API_KEY;
  } else {
    process.env.EXPO_PUBLIC_TBA_API_KEY = originalApiKey;
  }
  jest.restoreAllMocks();
});

describe('tbaService', () => {
  it('rejects invalid team numbers before making a request', async () => {
    const fetchMock = jest.fn();
    globalThis.fetch = fetchMock as typeof fetch;
    const service = await loadService();

    await expect(service.getTeam(0)).rejects.toThrow(
      'Team number must be a positive whole number.',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports a missing API key without making a request', async () => {
    const fetchMock = jest.fn();
    globalThis.fetch = fetchMock as typeof fetch;
    const service = await loadService(null);

    await expect(service.getTeam(589)).rejects.toThrow('TBA API key is missing');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('encodes event keys and sends the configured authorization header', async () => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse([]));
    globalThis.fetch = fetchMock as typeof fetch;
    const service = await loadService('secret-for-test');

    await service.getEventTeams(' event/key ');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url.endsWith('/event/event%2Fkey/teams/simple')).toBe(true);
    expect(options.headers).toMatchObject({
      'X-TBA-Auth-Key': 'secret-for-test',
      Accept: 'application/json',
    });
  });

  it('returns null for event data that is not available yet', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue(jsonResponse({}, 404)) as typeof fetch;
    const service = await loadService();

    await expect(service.getEventRankings('2026caven')).resolves.toBeNull();
  });

  it('rounds finite OPR values and rejects incomplete data', async () => {
    const service = await loadService();
    const getEventOPRs = jest.spyOn(service, 'getEventOPRs');

    getEventOPRs.mockResolvedValueOnce({
      oprs: { frc589: 12.36 },
      dprs: { frc589: 4.44 },
      ccwms: { frc589: 7.92 },
    });
    await expect(service.getTeamOPR(589, '2026caven')).resolves.toEqual({
      opr: 12.4,
      dpr: 4.4,
      ccwm: 7.9,
    });

    getEventOPRs.mockResolvedValueOnce({
      oprs: {},
      dprs: {},
      ccwms: {},
    });
    await expect(service.getTeamOPR(589, '2026caven')).resolves.toBeNull();
  });
});
