import type { TreeItem, ItemId, TreeStoreMethods } from './types/tree-store';

export class TreeStore implements TreeStoreMethods {
  private items: Map<ItemId, TreeItem>;
  private children: Map<ItemId, Set<ItemId>>;

  constructor(initialItems: TreeItem[] = []) {
    this.items = new Map();
    this.children = new Map();
    if (initialItems.length) this.initialize(initialItems);
  }

  public initialize(items: TreeItem[]): void {
    console.log(items);

    this.items.clear();
    this.children.clear();

    for (let i = 0, len = items.length; i < len; i++) {
      const it = items[i];
      this.items.set(it.id, { ...it });
    }

    for (let i = 0, len = items.length; i < len; i++) {
      const it = items[i];
      const parent = it.parent;
      if (parent !== null && parent !== undefined) {
        if (!this.items.has(parent)) {
          if (!this.children.has(parent)) this.children.set(parent, new Set());
        }
        let set = this.children.get(parent);
        if (!set) {
          set = new Set<ItemId>();
          this.children.set(parent, set);
        }
        set.add(it.id);
      } else {
        // root node: ensure it may have an entry in children map only if it has children later
      }
    }
  }

  public getAll(): TreeItem[] {
    return Array.from(this.items.values());
  }

  public getItem(id: ItemId): TreeItem | undefined {
    return this.items.get(id);
  }

  public getChildren(id: ItemId): TreeItem[] {
    const set = this.children.get(id);
    if (!set) return [];
    const out: TreeItem[] = [];

    for (const cid of set) {
      const c = this.items.get(cid);
      if (c) out.push(c);
    }
    // out.sort((a, b) => (a.id > b.id ? 1 : -1));
    return out;
  }

  public getAllChildren(id: ItemId): TreeItem[] {
    const out: TreeItem[] = [];
    const stack: ItemId[] = [];

    const rootChildren = this.children.get(id);
    if (!rootChildren) return out;

    for (const cid of rootChildren) stack.push(cid);

    while (stack.length) {
      const cur = stack.pop()!;
      const item = this.items.get(cur);
      if (item) out.push(item);

      const cset = this.children.get(cur);
      if (cset) {
        for (const cid of cset) stack.push(cid);
      }
    }

    return out;
  }

  public getAllParents(id: ItemId): TreeItem[] {
    const out: TreeItem[] = [];
    let current = this.items.get(id);
    while (current && current.parent !== null && current.parent !== undefined) {
      const p = this.items.get(current.parent);
      if (!p) break;
      out.push(p);
      current = p;
    }
    out.reverse();
    return out;
  }

  public hasChildren(id: ItemId): boolean {
    const s = this.children.get(id);
    return !!(s && s.size > 0);
  }

  public addItem(item: TreeItem): void {
    if (this.items.has(item.id)) {
      throw new Error(`Item with id ${String(item.id)} already exists`);
    }

    if (item.parent !== null && item.parent !== undefined && !this.items.has(item.parent)) {
      throw new Error(`Parent with id ${String(item.parent)} not found`);
    }

    this.items.set(item.id, { ...item });

    if (item.parent !== null && item.parent !== undefined) {
      let set = this.children.get(item.parent);
      if (!set) {
        set = new Set<ItemId>();
        this.children.set(item.parent, set);
      }
      set.add(item.id);
    }
  }

  public removeItem(id: ItemId): void {
    if (!this.items.has(id)) return;

    const toDelete: ItemId[] = [];
    const stack: ItemId[] = [id];

    while (stack.length) {
      const cur = stack.pop()!;
      toDelete.push(cur);
      const cset = this.children.get(cur);
      if (cset) {
        for (const cid of cset) stack.push(cid);
      }
    }

    for (const delId of toDelete) {
      const item = this.items.get(delId);
      if (item) {
        if (item.parent !== null && item.parent !== undefined) {
          const parentSet = this.children.get(item.parent);
          if (parentSet) {
            parentSet.delete(delId);
            if (parentSet.size === 0) this.children.delete(item.parent);
          }
        }
      }
      this.items.delete(delId);
      this.children.delete(delId);
    }
  }

  public updateItem(updated: TreeItem): void {
    const existing = this.items.get(updated.id);
    if (!existing) {
      throw new Error(`Item with id ${String(updated.id)} not found`);
    }

    const oldParent = existing.parent;
    const newParent = updated.parent ?? null;

    if (oldParent !== newParent) {
      if (oldParent !== null && oldParent !== undefined) {
        const set = this.children.get(oldParent);
        if (set) {
          set.delete(updated.id);
          if (set.size === 0) this.children.delete(oldParent);
        }
      }
      if (newParent !== null && newParent !== undefined) {
        if (!this.items.has(newParent)) {
          throw new Error(`New parent ${String(newParent)} not found`);
        }
        let set = this.children.get(newParent);
        if (!set) {
          set = new Set<ItemId>();
          this.children.set(newParent, set);
        }
        set.add(updated.id);
      }
    }

    this.items.set(updated.id, { ...updated });
  }

  public getFlattenedItems(): Array<TreeItem & { _level: number }> {
    const out: Array<TreeItem & { _level: number }> = [];
    const visited = new Set<ItemId>();

    const roots: TreeItem[] = [];
    for (const item of this.items.values()) {
      if (item.parent === null || item.parent === undefined) roots.push(item);
    }

    const dfs = (start: TreeItem, level: number) => {
      const stack: Array<{ id: ItemId; level: number }> = [{ id: start.id, level }];
      while (stack.length) {
        const frame = stack.pop()!;
        if (visited.has(frame.id)) continue;
        const node = this.items.get(frame.id);
        if (!node) continue;
        visited.add(frame.id);
        out.push({ ...node, _level: frame.level });

        const cset = this.children.get(frame.id);
        if (cset && cset.size > 0) {
          const arr = Array.from(cset);
          for (let i = arr.length - 1; i >= 0; i--) {
            stack.push({ id: arr[i], level: frame.level + 1 });
          }
        }
      }
    };

    for (let i = 0, len = roots.length; i < len; i++) {
      const r = roots[i];
      if (!visited.has(r.id)) dfs(r, 0);
    }

    if (visited.size < this.items.size) {
      for (const item of this.items.values()) {
        if (!visited.has(item.id)) dfs(item, 0);
      }
    }

    return out;
  }

  public toJSON(): TreeItem[] {
    return this.getAll();
  }

  public static fromJSON(items: TreeItem[]): TreeStore {
    return new TreeStore(items);
  }

  public size(): number {
    return this.items.size;
  }
}

export default TreeStore;
