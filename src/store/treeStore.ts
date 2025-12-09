import { defineStore } from 'pinia';
import { TreeStore } from '../TreeStore';
import type { TreeItem, ItemId } from '../types/tree-store';

export const useTreeStore = defineStore('tree', {
    state: () => ({
        core: new TreeStore(),
        version: 0
    }),

    getters: {
        allItems(state): TreeItem[] {
            state.version;
            return state.core.getAll();
        },

        rootItems(state): TreeItem[] {
            state.version;
            return state.core.getAll().filter(i => i.parent === null);
        },

        flattenedItems(state): TreeItem[] {
            state.version;
            return state.core.getFlattenedItems();
        },

        totalItems(state): number {
            state.version;
            return state.core.getAll().length;
        }
    },

    actions: {
        initialize(items: TreeItem[]) {
            this.core.initialize(items);
            this.version++;
        },

        addItem(item: TreeItem) {
            this.core.addItem(item);
            this.version++;
        },

        updateItem(item: TreeItem) {
            this.core.updateItem(item);
            this.version++;
        },

        removeItem(id: ItemId) {
            this.core.removeItem(id);
            this.version++;
        },

        getItem(id: ItemId) {
            return this.core.getItem(id);
        },

        getChildren(id: ItemId) {
            return this.core.getChildren(id);
        },

        getAllChildren(id: ItemId) {
            return this.core.getAllChildren(id);
        },

        getAllParents(id: ItemId) {
            return this.core.getAllParents(id);
        },

        hasChildren(id: ItemId) {
            return this.core.hasChildren(id);
        },

        importFromJSON(items: TreeItem[]) {
            this.initialize(items);
        },

        exportToJSON() {
            return this.core.toJSON();
        }
    }
});
