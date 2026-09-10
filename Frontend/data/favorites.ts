import { persistentStorage } from '../lib/storage';

class FavoritesStorage {
  private static readonly FAVORITES_KEY = 'favorited_teams';
  private static mutationQueue: Promise<void> = Promise.resolve();

  private static favoriteKey(teamNumber: number, regionalCode: string): string {
    if (!Number.isInteger(teamNumber) || teamNumber <= 0) {
      throw new Error('Team number must be a positive whole number.');
    }

    const normalizedRegionalCode = typeof regionalCode === 'string'
      ? regionalCode.trim()
      : '';
    if (!normalizedRegionalCode) {
      throw new Error('Regional code is required.');
    }

    return `${teamNumber}-${normalizedRegionalCode}`;
  }

  private static parseFavorites(rawValue: string | null): string[] {
    if (!rawValue) return [];

    try {
      const parsed: unknown = JSON.parse(rawValue);
      if (!Array.isArray(parsed)) {
        console.warn('Ignoring invalid favorites data in local storage.');
        return [];
      }

      // Deduplicate old data while discarding malformed entries.
      return [...new Set(
        parsed.filter(
          (value): value is string => typeof value === 'string' && value.length > 0,
        ),
      )];
    } catch {
      console.warn('Ignoring unreadable favorites data in local storage.');
      return [];
    }
  }

  private static async readFavorites(): Promise<string[]> {
    const data = await persistentStorage.getItem(this.FAVORITES_KEY);
    return this.parseFavorites(data);
  }

  private static enqueueMutation<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.mutationQueue.then(
      () => operation(),
      () => operation(),
    );

    // Keep the queue usable after an individual storage operation fails.
    this.mutationQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  static async addFavorite(teamNumber: number, regionalCode: string): Promise<void> {
    const key = this.favoriteKey(teamNumber, regionalCode);

    try {
      await this.enqueueMutation(async () => {
        const favorites = await this.readFavorites();
        if (favorites.includes(key)) return;

        await persistentStorage.setItem(
          this.FAVORITES_KEY,
          JSON.stringify([...favorites, key]),
        );
      });
    } catch (error) {
      console.error('Error adding favorite:', error);
      throw error;
    }
  }

  static async removeFavorite(teamNumber: number, regionalCode: string): Promise<void> {
    const key = this.favoriteKey(teamNumber, regionalCode);

    try {
      await this.enqueueMutation(async () => {
        const favorites = await this.readFavorites();
        const filtered = favorites.filter((favorite) => favorite !== key);
        if (filtered.length === favorites.length) return;

        await persistentStorage.setItem(this.FAVORITES_KEY, JSON.stringify(filtered));
      });
    } catch (error) {
      console.error('Error removing favorite:', error);
      throw error;
    }
  }

  static async getFavorites(): Promise<string[]> {
    try {
      await this.mutationQueue;
      return await this.readFavorites();
    } catch (error) {
      console.error('Error getting favorites:', error);
      return [];
    }
  }

  static async isFavorited(teamNumber: number, regionalCode: string): Promise<boolean> {
    const key = this.favoriteKey(teamNumber, regionalCode);

    try {
      await this.mutationQueue;
      const favorites = await this.readFavorites();
      return favorites.includes(key);
    } catch (error) {
      console.error('Error checking if favorited:', error);
      return false;
    }
  }

  static async clearFavorites(): Promise<void> {
    try {
      await this.enqueueMutation(() => persistentStorage.removeItem(this.FAVORITES_KEY));
    } catch (error) {
      console.error('Error clearing favorites:', error);
      throw error;
    }
  }

  static async toggleFavorite(
    teamNumber: number,
    regionalCode: string,
  ): Promise<boolean> {
    const key = this.favoriteKey(teamNumber, regionalCode);

    try {
      return await this.enqueueMutation(async () => {
        const favorites = await this.readFavorites();
        const wasFavorited = favorites.includes(key);
        const nextFavorites = wasFavorited
          ? favorites.filter((favorite) => favorite !== key)
          : [...favorites, key];

        await persistentStorage.setItem(
          this.FAVORITES_KEY,
          JSON.stringify(nextFavorites),
        );
        return !wasFavorited;
      });
    } catch (error) {
      console.error('Error toggling favorite:', error);
      throw error;
    }
  }
}

export default FavoritesStorage;
