/// <reference types="jest" />

import AppCache from '../cache';
import FavoritesStorage from '../favorites';
import { persistentStorage } from '../../lib/storage';

const mockStore = new Map<string, string>();

jest.mock('../../lib/storage', () => ({
  persistentStorage: {
    getItem: jest.fn(async (key: string) => mockStore.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      mockStore.set(key, value);
    }),
    removeItem: jest.fn(async (key: string) => {
      mockStore.delete(key);
    }),
  },
}));

beforeEach(() => {
  mockStore.clear();
  jest.restoreAllMocks();
});

describe('AppCache', () => {
  it('normalizes and restores the selected team and regional', async () => {
    await AppCache.saveData(589, ' 2026caven ');

    await expect(AppCache.getData()).resolves.toEqual({
      teamNumber: 589,
      regional: '2026caven',
    });
  });

  it('serializes partial updates so concurrent writes are not lost', async () => {
    await Promise.all([
      AppCache.updateTeamNumber(589),
      AppCache.updateRegional('2026cass'),
    ]);

    await expect(AppCache.getData()).resolves.toEqual({
      teamNumber: 589,
      regional: '2026cass',
    });
  });

  it('switches competitions and restores the choice without losing the scout team or favorites', async () => {
    await AppCache.saveData(589, '2026cass');
    await FavoritesStorage.addFavorite(254, '2026cass');

    await AppCache.updateRegional('Demo');
    await expect(AppCache.getData()).resolves.toEqual({ teamNumber: 589, regional: 'Demo' });
    await expect(FavoritesStorage.getFavorites()).resolves.toEqual(['254-2026cass']);

    await AppCache.updateRegional('2026cass');
    await expect(AppCache.getData()).resolves.toEqual({ teamNumber: 589, regional: '2026cass' });
  });

  it('keeps the current competition after a failed save and allows retrying', async () => {
    await AppCache.saveData(589, '2026cass');
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.mocked(persistentStorage.setItem).mockRejectedValueOnce(new Error('Storage unavailable'));

    await expect(AppCache.updateRegional('Demo')).rejects.toThrow('Storage unavailable');
    await expect(AppCache.getData()).resolves.toEqual({ teamNumber: 589, regional: '2026cass' });

    await AppCache.updateRegional('Demo');
    await expect(AppCache.getData()).resolves.toEqual({ teamNumber: 589, regional: 'Demo' });
  });

  it('treats malformed persisted JSON as an empty cache', async () => {
    mockStore.set('app_cache_data', '{not-json');
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);

    await expect(AppCache.getData()).resolves.toBeNull();
  });
});

describe('FavoritesStorage', () => {
  it('toggles a favorite without creating duplicates', async () => {
    await FavoritesStorage.addFavorite(589, '2026caven');
    await FavoritesStorage.addFavorite(589, '2026caven');

    await expect(FavoritesStorage.getFavorites()).resolves.toEqual([
      '589-2026caven',
    ]);
    await expect(
      FavoritesStorage.toggleFavorite(589, '2026caven'),
    ).resolves.toBe(false);
    await expect(FavoritesStorage.getFavorites()).resolves.toEqual([]);
  });

  it('rejects invalid favorite keys', async () => {
    await expect(FavoritesStorage.addFavorite(0, '2026caven')).rejects.toThrow(
      'Team number must be a positive whole number.',
    );
    await expect(FavoritesStorage.addFavorite(589, ' ')).rejects.toThrow(
      'Regional code is required.',
    );
  });
});
