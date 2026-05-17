import { db, CustomViewEntity, TaskFilters } from './Database';

export class LocalCustomViewService {
  async getAllViews(): Promise<CustomViewEntity[]> {
    return await db.customViews.orderBy('updatedAt').reverse().toArray();
  }

  async getView(id: string): Promise<CustomViewEntity | undefined> {
    return await db.customViews.get(id);
  }

  async saveView(view: CustomViewEntity): Promise<void> {
    await db.customViews.put({
      ...view,
      updatedAt: Date.now()
    });
  }

  async deleteView(id: string): Promise<void> {
    await db.customViews.delete(id);
  }

  getDefaultFilters(): TaskFilters {
    return {
      status: 'all',
      projectIds: [],
      dateType: 'any',
      relativeDates: []
    };
  }
}

export const localCustomViewService = new LocalCustomViewService();
