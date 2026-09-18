import { persistentStorage } from '../lib/storage';

export interface CacheData {
  teamNumber: number;
  regional: string;
}

class AppCache {
  private static readonly CACHE_KEY = 'app_cache_data';
  private static mutationQueue: Promise<void> = Promise.resolve();

  private static validateTeamNumber(teamNumber: number): number {
    // Zero represents "no team selected" in the existing app flow.
    if (!Number.isInteger(teamNumber) || teamNumber < 0) {
      throw new Error('Team number must be a non-negative whole number.');
    }
    return teamNumber;
  }

  private static normalizeRegional(regional: string): string {
    if (typeof regional !== 'string') {
      throw new Error('Regional code must be text.');
    }
    return regional.trim();
  }

  private static parseData(rawValue: string | null): CacheData | null {
    if (!rawValue) return null;

    try {
      const parsed: unknown = JSON.parse(rawValue);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Cache value is not an object.');
      }

      const candidate = parsed as Partial<CacheData>;
      if (
        !Number.isInteger(candidate.teamNumber) ||
        (candidate.teamNumber ?? -1) < 0 ||
        typeof candidate.regional !== 'string'
      ) {
        throw new Error('Cache fields are invalid.');
      }

      return {
        teamNumber: candidate.teamNumber as number,
        regional: candidate.regional.trim(),
      };
    } catch {
      // A stale or partially-written cache should behave like an empty cache,
      // rather than preventing the app from loading.
      console.warn('Ignoring invalid app cache data in local storage.');
      return null;
    }
  }

  private static async readData(): Promise<CacheData | null> {
    const data = await persistentStorage.getItem(this.CACHE_KEY);
    return this.parseData(data);
  }

  private static async writeData(data: CacheData): Promise<void> {
    await persistentStorage.setItem(this.CACHE_KEY, JSON.stringify(data));
  }

  private static enqueueMutation<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.mutationQueue.then(
      () => operation(),
      () => operation(),
    );

    this.mutationQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  static async saveData(teamNumber: number, regional: string): Promise<void> {
    try {
      const data: CacheData = {
        teamNumber: this.validateTeamNumber(teamNumber),
        regional: this.normalizeRegional(regional),
      };
      await this.enqueueMutation(() => this.writeData(data));
    } catch (error) {
      console.error('Error saving data to cache:', error);
      throw error;
    }
  }

  static async getData(): Promise<CacheData | null> {
    try {
      // Return data after any already-requested update has completed.
      await this.mutationQueue;
      return await this.readData();
    } catch (error) {
      console.error('Error reading data from cache:', error);
      throw error;
    }
  }

  static async clearData(): Promise<void> {
    try {
      await this.enqueueMutation(() => persistentStorage.removeItem(this.CACHE_KEY));
    } catch (error) {
      console.error('Error clearing cache:', error);
      throw error;
    }
  }

  static async updateTeamNumber(teamNumber: number): Promise<void> {
    try {
      const normalizedTeamNumber = this.validateTeamNumber(teamNumber);
      await this.enqueueMutation(async () => {
        const currentData = await this.readData();
        await this.writeData({
          teamNumber: normalizedTeamNumber,
          regional: currentData?.regional ?? '',
        });
      });
    } catch (error) {
      console.error('Error updating team number:', error);
      throw error;
    }
  }

  static async updateRegional(regional: string): Promise<void> {
    try {
      const normalizedRegional = this.normalizeRegional(regional);
      await this.enqueueMutation(async () => {
        const currentData = await this.readData();
        await this.writeData({
          teamNumber: currentData?.teamNumber ?? 0,
          regional: normalizedRegional,
        });
      });
    } catch (error) {
      console.error('Error updating regional:', error);
      throw error;
    }
  }
}

export default AppCache;
