import { computed } from 'vue';
import { useTreeStore } from '../store/treeStore';
import type { TreeItem } from '../types/tree-store';

export const useTree = () => {
    const store = useTreeStore();

    return {
        store,

        items: computed(() => store.allItems),
        flattenedItems: computed(() => store.flattenedItems),
        stats: computed(() => ({
            total: store.totalItems,
            roots: store.rootItems.length
        })),
        version: computed(() => store.version),

        getItem: store.getItem,
        getChildren: store.getChildren,
        getAllChildren: store.getAllChildren,
        getAllParents: store.getAllParents,
        hasChildren: store.hasChildren,

        addItem: store.addItem,
        removeItem: store.removeItem,
        updateItem: store.updateItem,
        initialize: store.initialize,

        exportToJSON: store.exportToJSON,
        importFromJSON: store.importFromJSON
    };
};
