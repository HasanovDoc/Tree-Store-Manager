export type ItemId = number | string;

export interface TreeItem {
    id: ItemId;
    parent: ItemId | null;
    label: string;
    [key: string]: any;
    value?: string | number;
}

export interface TreeStoreMethods {
    getAll(): TreeItem[];
    getItem(id: ItemId): TreeItem | undefined;
    getChildren(id: ItemId): TreeItem[];
    getAllChildren(id: ItemId): TreeItem[];
    getAllParents(id: ItemId): TreeItem[];
    addItem(item: TreeItem): void;
    removeItem(id: ItemId): void;
    updateItem(item: TreeItem): void;
}