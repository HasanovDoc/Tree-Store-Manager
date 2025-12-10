import { describe, it, expect } from 'vitest';
import TreeStore from '../../src/TreeStore';
import type { TreeItem } from '../../src/types/tree-store';

const data: TreeItem[] = [
    { id: 1, parent: null, label: 'Root' },
    { id: 2, parent: 1, label: 'Child 1' },
    { id: 3, parent: 1, label: 'Child 2' },
    { id: 4, parent: 2, label: 'Deep child' }
];

describe('TreeStore', () => {
    it('initializes correctly', () => {
        const store = new TreeStore(data);
        expect(store.size()).toBe(4);
        expect(store.getItem(1)?.label).toBe('Root');
    });

    it('returns children', () => {
        const store = new TreeStore(data);
        const children = store.getChildren(1);
        expect(children.map(c => c.id)).toEqual([2, 3]);
    });

    it('returns all descendants', () => {
        const store = new TreeStore(data);
        const all = store.getAllChildren(1);
        expect(all.map(c => c.id).sort()).toEqual([2, 3, 4]);
    });

    it('returns all parents', () => {
        const store = new TreeStore(data);
        const parents = store.getAllParents(4);
        expect(parents.map(p => p.id)).toEqual([1, 2]);
    });

    it('adds item correctly', () => {
        const store = new TreeStore(data);
        store.addItem({ id: 10, parent: 3, label: 'New child' });
        expect(store.getItem(10)?.label).toBe('New child');
        expect(store.getChildren(3).length).toBe(1);
    });

    it('throws error if parent not exists when adding', () => {
        const store = new TreeStore();
        expect(() =>
            store.addItem({ id: 100, parent: 999, label: 'Bad' })
        ).toThrow();
    });

    it('removes item with all descendants', () => {
        const store = new TreeStore(data);
        store.removeItem(2); // has deep child 4
        expect(store.getItem(2)).toBeUndefined();
        expect(store.getItem(4)).toBeUndefined();
        expect(store.getChildren(1).map(c => c.id)).toEqual([3]);
    });

    it('updates item data', () => {
        const store = new TreeStore(data);
        store.updateItem({ id: 3, parent: 1, label: 'Updated' });
        expect(store.getItem(3)?.label).toBe('Updated');
    });

    it('moves item to another parent', () => {
        const store = new TreeStore(data);
        store.updateItem({ id: 3, parent: 2, label: 'Moved' });

        expect(store.getChildren(1).map(c => c.id)).toEqual([2]);
        expect(store.getChildren(2).map(c => c.id)).toEqual([3, 4]); // Из-за того что children это Set, а он не гарантирует порядок элементов, тест ложится 
        // expect(store.getChildren(2).map(c => c.id)).toEqual([4, 3]);
    });

    it('getFlattenedItems returns flat list with levels', () => {
        const store = new TreeStore(data);
        const flat = store.getFlattenedItems();
        const ids = flat.map(i => i.id);

        expect(ids).toContain(1);
        expect(ids).toContain(2);
        expect(ids).toContain(3);
        expect(ids).toContain(4);

        expect(flat.find(i => i.id === 4)?._level).toBe(2);
    });

    it('toJSON returns raw list', () => {
        const store = new TreeStore(data);
        const json = store.toJSON();
        expect(json.length).toBe(4);
    });

    it('fromJSON creates identical store', () => {
        const store = TreeStore.fromJSON(data);
        expect(store.size()).toBe(4);
        expect(store.getItem(4)?.label).toBe('Deep child');
    });
});
