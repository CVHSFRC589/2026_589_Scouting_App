import AsyncStorage from '@react-native-async-storage/async-storage';

class FavoritesStorage {
  private static readonly FAVORITES_KEY = 'favorited_teams';

  /**
   * Add a team to favorites
   */
  static async addFavorite(teamNumber: number, regionalCode: string): Promise<void> {
    try {
      const favorites = await this.getFavorites();
      const key = `${teamNumber}-${regionalCode}`;
      
      if (!favorites.includes(key)) {
        favorites.push(key);
        await AsyncStorage.setItem(this.FAVORITES_KEY, JSON.stringify(favorites));
      }
    } catch (error) {
      console.error('Error adding favorite:', error);
      throw error;
    }
  }

  /**
   * Remove a team from favorites
   */
  static async removeFavorite(teamNumber: number, regionalCode: string): Promise<void> {
    try {
      const favorites = await this.getFavorites();
      const key = `${teamNumber}-${regionalCode}`;
      
      const filtered = favorites.filter(fav => fav !== key);
      await AsyncStorage.setItem(this.FAVORITES_KEY, JSON.stringify(filtered));
    } catch (error) {
      console.error('Error removing favorite:', error);
      throw error;
    }
  }

  /**
   * Get all favorited teams
   */
  static async getFavorites(): Promise<string[]> {
    try {
      const data = await AsyncStorage.getItem(this.FAVORITES_KEY);
      if (data) {
        return JSON.parse(data) as string[];
      }
      return [];
    } catch (error) {
      console.error('Error getting favorites:', error);
      return [];
    }
  }

  /**
   * Check if a team is favorited
   */
  static async isFavorited(teamNumber: number, regionalCode: string): Promise<boolean> {
    try {
      const favorites = await this.getFavorites();
      const key = `${teamNumber}-${regionalCode}`;
      return favorites.includes(key);
    } catch (error) {
      console.error('Error checking if favorited:', error);
      return false;
    }
  }

  /**
   * Clear all favorites
   */
  static async clearFavorites(): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.FAVORITES_KEY);
    } catch (error) {
      console.error('Error clearing favorites:', error);
      throw error;
    }
  }

  /**
   * Toggle favorite status
   */
  static async toggleFavorite(teamNumber: number, regionalCode: string): Promise<boolean> {
    try {
      const isFav = await this.isFavorited(teamNumber, regionalCode);
      if (isFav) {
        await this.removeFavorite(teamNumber, regionalCode);
        return false;
      } else {
        await this.addFavorite(teamNumber, regionalCode);
        return true;
      }
    } catch (error) {
      console.error('Error toggling favorite:', error);
      throw error;
    }
  }
}

export default FavoritesStorage;
