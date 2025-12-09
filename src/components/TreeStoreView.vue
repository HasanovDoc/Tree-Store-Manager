<template>
  <div class="tree-store-view">
    <div class="header">
      <h1>🌳 Tree Store Manager</h1>
      <div class="stats-bar">
        <div class="stat-item">
          <span class="stat-label">Всего элементов:</span>
          <span class="stat-value">{{ stats.total }}</span>
        </div>
      </div>
    </div>

    <div class="controls-panel">
      <div class="controls-left">
        <button 
          @click="openAddDialog(null)" 
          class="btn btn-primary"
          :disabled="isProcessing"
        >
          <span class="icon">➕</span>
          Добавить корневой элемент
        </button>
        
        <button 
          @click="addRandomItem" 
          class="btn btn-secondary"
          :disabled="isProcessing"
        >
          <span class="icon">🎲</span>
          Добавить случайный
        </button>
        
        <button 
          @click="exportToJSON" 
          class="btn btn-outline"
          :disabled="isProcessing"
        >
          <span class="icon">📥</span>
          Экспорт JSON
        </button>
        
        <label class="btn btn-outline file-upload">
          <input 
            type="file" 
            accept=".json" 
            @change="importFromJSON" 
            :disabled="isProcessing"
          />
          <span class="icon">📤</span>
          Импорт JSON
        </label>
      </div>
      
      <div class="controls-right">
        <div class="search-box">
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Поиск по названию или ID..."
            class="search-input"
          />
          <span class="search-icon">🔍</span>
        </div>
        
        <button 
          @click="refreshGrid" 
          class="btn btn-icon"
          title="Обновить таблицу"
        >
          <span class="icon">🔄</span>
        </button>
      </div>
    </div>

    <div v-if="selectedItem" class="selection-info">
      <div class="selection-header">
        <h3>Выбранный элемент: {{ selectedItem.label }}</h3>
        <div class="selection-actions">
          <button 
            @click="editSelectedItem" 
            class="btn btn-sm btn-edit"
          >
            ✏️ Редактировать
          </button>
          <button 
            @click="addChildToSelected" 
            class="btn btn-sm btn-primary"
          >
            ➕ Добавить потомка
          </button>
          <button 
            @click="removeSelectedItem" 
            class="btn btn-sm btn-danger"
          >
            🗑️ Удалить
          </button>
        </div>
      </div>
      
      <div class="selection-details">
        <div class="detail-item">
          <strong>ID:</strong> {{ selectedItem.id }}
        </div>
        <div class="detail-item">
          <strong>Родитель:</strong> {{ selectedItem.parent ?? 'null (корень)' }}
        </div>
        <div class="detail-item">
          <strong>Категория:</strong> {{ selectedItem.category }}
        </div>
        <div class="detail-item">
          <strong>Количество детей:</strong> {{ selectedChildren.length }}
        </div>
        <div class="detail-item" v-if="selectedParents.length > 0">
          <strong>Путь к корню:</strong>
          <span class="breadcrumbs">
            <template v-for="(parent, index) in selectedParents" :key="parent.id">
              {{ parent.label }}
              <span v-if="index < selectedParents.length - 1"> → </span>
            </template>
          </span>
        </div>
      </div>
    </div>

    <div v-if="gridReadyToRender" class="ag-grid-container">
    <ag-grid-vue
        ref="agGridRef"
        class="ag-theme-alpine-dark"
        style="width: 100%; height: 70vh;"
        :columnDefs="columnDefs"
        :rowData="filteredRowData"
        :getRowId="getRowId"
        :groupDefaultExpanded="1"
        :getDataPath="getDataPath"
        :defaultColDef="defaultColDef"
        :rowSelection="{ mode: 'singleRow' }"
        :components="{ ActionCellRenderer }"
        :context="{ editItem, deleteItem, addChild }"
        :treeData="true"
        @grid-ready="onGridReady"
        @row-selected="onRowSelected"
        @row-double-clicked="onRowDoubleClicked"
    />
    </div>

    <TreeDialog
      v-if="showDialog"
      :item="currentItem"
      :parent-id="dialogParentId"
      :is-edit-mode="isEditMode"
      :all-items="allItems"
      :is-loading="isProcessing"
      @save="handleSave"
      @cancel="closeDialog"
    />

    <Transition name="slide-fade">
      <div v-if="notification.message" class="notification" :class="notification.type">
        <span class="notification-icon">
          {{ notification.type === 'success' ? '✅' : '❌' }}
        </span>
        <span class="notification-text">{{ notification.message }}</span>
        <button @click="clearNotification" class="notification-close">×</button>
      </div>
    </Transition>

    <div v-if="showDeleteConfirm" class="modal-overlay">
      <div class="modal-content">
        <h3>Подтверждение удаления</h3>
        <p>
          Вы уверены, что хотите удалить элемент 
          <strong>"{{ selectedItem?.label }}"</strong> 
          и все его дочерние элементы ({{ selectedAllChildren.length }} шт.)?
        </p>
        <div class="modal-actions">
          <button @click="confirmDelete" class="btn btn-danger">
            🗑️ Удалить ({{ selectedAllChildren.length + 1 }} элементов)
          </button>
          <button @click="cancelDelete" class="btn btn-secondary">
            Отмена
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick } from 'vue';
import { AgGridVue } from 'ag-grid-vue3';
import { ModuleRegistry, ClientSideRowModelModule, RowSelectionModule, ColumnAutoSizeModule, ClientSideRowModelApiModule, CellStyleModule, NumberFilterModule, TextFilterModule} from 'ag-grid-community';
import { RowGroupingModule, PivotModule, TreeDataModule, MasterDetailModule, SetFilterModule, MenuModule } from 'ag-grid-enterprise';
import ActionCellRenderer from './ActionCellRenderer.vue'

import type { ColDef, RowSelectedEvent, RowDoubleClickedEvent, GridReadyEvent, GridApi, GetRowIdFunc, GetRowIdParams, } from 'ag-grid-community';
import { useTree } from '../composables/useTree';
import TreeDialog from './TreeDialog.vue';
import type { TreeItem, ItemId } from '../types/tree-store';

ModuleRegistry.registerModules([
    ClientSideRowModelModule,
    RowGroupingModule,
    PivotModule,
    TreeDataModule,
    MasterDetailModule,
    SetFilterModule,
    MenuModule,
    RowSelectionModule,
    ColumnAutoSizeModule,
    ClientSideRowModelApiModule,
    CellStyleModule,
    NumberFilterModule,
    TextFilterModule,
]);



const {
  store,
  items,
  flattenedItems,
  stats,
  getItem,
  getChildren,
  getAllChildren,
  getAllParents,
  addItem,
  removeItem,
  updateItem,
  initialize,
  safeAddItem,
  safeUpdateItem,
  exportToJSON: exportTree,
  importFromJSON: importTree,
} = useTree();

const agGridRef = ref<any | null>(null);
const gridApi = ref<GridApi | null>(null);
const showDialog = ref(false);
const showDeleteConfirm = ref(false);
const isProcessing = ref(false);
const isEditMode = ref(false);
const searchQuery = ref('');
const selectedItemId = ref<ItemId | null>(null);
const gridReadyToRender = ref(false);
const deleteItem = (id: ItemId) => initiateDelete(id)
const addChild = (id: ItemId) => openAddDialog(id)

const currentItem = ref<TreeItem>({
  id: '',
  parent: null,
  label: '',
  value: '',
});

const dialogParentId = ref<ItemId | null>(null);

const notification = ref({
  message: '',
  type: 'success' as 'success' | 'error',
});

const initialItems: TreeItem[] = [
  { id: 1, parent: null, label: 'Главный узел', value: 'root', description: 'Корневой элемент' },
  { id: 'child_1', parent: 1, label: 'Дочерний узел 1', value: 'child1', priority: 'high' },
  { id: 'child_2', parent: 1, label: 'Дочерний узел 2', value: 'child2', priority: 'medium' },
  { id: 4, parent: 'child_1', label: 'Вложенный узел', value: 'nested', tags: ['important', 'test'] },
  { id: 5, parent: null, label: 'Другой корень', value: 'another', status: 'active' },
  { id: 6, parent: 5, label: 'Потомок другого корня', value: 'descendant', status: 'pending' },
  { id: 7, parent: 6, label: 'Глубокий потомок', value: 'deep', status: 'completed' },
  { id: 'custom_id', parent: null, label: 'Элемент с строковым ID', value: 'string_id', customField: 'test' },
];

const version = computed(() => store.version || 0);

const allItems = computed(() => store.allItems);

const selectedItem = computed(() => 
  selectedItemId.value ? getItem(selectedItemId.value) : null
);

const selectedChildren = computed(() => 
  selectedItemId.value ? getChildren(selectedItemId.value) : []
);

const selectedAllChildren = computed(() => 
  selectedItemId.value ? getAllChildren(selectedItemId.value) : []
);

const selectedParents = computed(() => 
  selectedItemId.value ? getAllParents(selectedItemId.value) : []
);

const rowData = computed(() => {
    return allItems.value.map((item, index) => ({
    ...item,
    rowNumber: index + 1,
    category: store.hasChildren(item.id) ? 'Группа' : 'Элемент',
    hasChildren: store.hasChildren(item.id),
    childrenCount: store.getChildren(item.id).length,
    parentLabel: item.parent ? getItem(item.parent)?.label : '-',
    _level: item._level,
    value: (item as any).value ?? '',
    }));
});

const filteredRowData = computed(() => {   
    if (!searchQuery.value.trim()) return rowData.value;

    const query = searchQuery.value.toLowerCase();
    return rowData.value.filter(item => 
    item.label.toLowerCase().includes(query) ||
    item.id.toString().toLowerCase().includes(query) ||
    (item.value && item.value.toString().toLowerCase().includes(query))
);
});

const getRowId = ref<GetRowIdFunc>((params: GetRowIdParams) =>
    String(params.data.id),
);

const columnDefs = ref<ColDef[]>([
//   {
//     field: 'rowNumber',
//     headerName: '№',
//     width: 70,
//     sortable: true,
//     filter: 'agNumberColumnFilter',
//     cellClass: 'row-number-cell',
//   },
  {
    field: 'id',
    headerName: 'Row ID',
    cellDataType: 'string',
    width: 120,
    sortable: true,
    filter: 'agTextColumnFilter',
    cellClass: 'id-cell',
  },
  {
    field: 'label',
    headerName: 'Название',
    width: 250,
    sortable: true,
    filter: 'agTextColumnFilter',
    cellRenderer: 'agGroupCellRenderer',
    cellClass: 'label-cell',
  },
  {
    field: 'category',
    headerName: 'Категория',
    width: 120,
    sortable: true,
    filter: 'agSetColumnFilter',
    cellClass: (params) => 
      params.value === 'Группа' ? 'group-cell' : 'element-cell',
  },
  {
    field: 'parentLabel',
    headerName: 'Родитель',
    width: 150,
    sortable: true,
    filter: 'agTextColumnFilter',
  },
//   {
//     field: 'childrenCount',
//     headerName: 'Детей',
//     width: 80,
//     sortable: true,
//     filter: 'agNumberColumnFilter',
//     cellClass: 'children-count-cell',
//   },
  {
    field: 'value',
    headerName: 'Значение',
    width: 120,
    sortable: true,
    filter: 'agTextColumnFilter',
  },
//   {
//     field: '_level',
//     headerName: 'Уровень',
//     width: 90,
//     sortable: true,
//     filter: 'agNumberColumnFilter',
//     valueFormatter: (params) => `Уровень ${params.value}`,
//   },
  {
    headerName: 'Действия',
    width: 150,
    sortable: false,
    filter: false,
    cellRenderer: 'ActionCellRenderer',
    pinned: 'right',
  },
]);

const autoGroupColumnDef = ref({
  headerName: 'Дерево элементов',
  minWidth: 300,
  cellRendererParams: {
    suppressCount: true,
    innerRenderer: (params: any) => {
      const item = params.data;
      const level = item._level || 0;
      const indent = '  '.repeat(level);
      
      const container = document.createElement('div');
      container.className = 'tree-cell';
      container.style.paddingLeft = `${level * 20}px`;
      
      const icon = document.createElement('span');
      icon.className = 'tree-icon';
      icon.innerHTML = item.hasChildren ? '📁' : '📄';
      icon.style.marginRight = '8px';
      
      const label = document.createElement('span');
      label.textContent = `${indent}${item.label}`;
      label.className = 'tree-label';
      
      container.appendChild(icon);
      container.appendChild(label);
      
      return container;
    },
  },
});

const defaultColDef = ref({
  resizable: true,
  sortable: true,
  filter: true,
  flex: 1,
});

const getDataPath = (data: any): string[] => {
  const path: string[] = [];
  const buildPath = (itemId: ItemId) => {
    const item = getItem(itemId);
    if (item) {
      path.unshift(item.label);
      if (item.parent !== null) {
        buildPath(item.parent);
      }
    }
  };
  buildPath(data.id);
  return path;
};

const onGridReady = async (params: GridReadyEvent) => {
  gridApi.value = params.api;
  await nextTick();
  params.api.sizeColumnsToFit();
  params.api.expandAll();
};

const onRowSelected = (event: RowSelectedEvent) => {
  if (event.node.isSelected()) {
    selectedItemId.value = event.data.id;
  } else if (selectedItemId.value === event.data.id) {
    selectedItemId.value = null;
  }
};

const onRowDoubleClicked = (event: RowDoubleClickedEvent) => {
  editItem(event.data.id);
};

const openAddDialog = (parentId: ItemId | null) => {
  dialogParentId.value = parentId;
  currentItem.value = {
    id: '',
    parent: parentId,
    label: '',
    value: '',
  };
  isEditMode.value = false;
  showDialog.value = true;
};

const addChildToSelected = () => {
  if (selectedItem.value) {
    openAddDialog(selectedItem.value.id);
  }
};

const editSelectedItem = () => {
  if (selectedItem.value) {
    editItem(selectedItem.value.id);
  }
};

const editItem = (id: ItemId) => {
  const item = getItem(id);
  if (item) {
    currentItem.value = { ...item };
    isEditMode.value = true;
    showDialog.value = true;
  }
};

const initiateDelete = (id: ItemId) => {
  const item = getItem(id);
  if (item) {
    selectedItemId.value = id;
    showDeleteConfirm.value = true;
  }
};

const removeSelectedItem = () => {
  if (selectedItem.value) {
    initiateDelete(selectedItem.value.id);
  }
};

const confirmDelete = async () => {
  if (!selectedItemId.value) return;
  
  try {
    isProcessing.value = true;
    removeItem(selectedItemId.value);
    
    showNotification('Элемент и все его потомки успешно удалены', 'success');
    selectedItemId.value = null;
  } catch (error: any) {
    showNotification(`Ошибка при удалении: ${error.message}`, 'error');
  } finally {
    isProcessing.value = false;
    showDeleteConfirm.value = false;
  }
};

const cancelDelete = () => {
  showDeleteConfirm.value = false;
};

const handleSave = async (item: TreeItem) => {
  try {
    isProcessing.value = true;
    
    if (isEditMode.value) {
      await safeUpdateItem(item);
      showNotification('Элемент успешно обновлен', 'success');
    } else {
      await addItem(item);
      showNotification('Элемент успешно добавлен', 'success');
    }
    
    closeDialog();

    if (item.parent && gridApi.value) {
      const parentNode = gridApi.value.getRowNode(item.parent?.toString());
      if (parentNode) {
        parentNode.setExpanded(true);
      }
    }
    
  } catch (error: any) {
    showNotification(`Ошибка: ${error.message}`, 'error');
  } finally {
    isProcessing.value = false;
  }
};

const closeDialog = () => {
  showDialog.value = false;
  currentItem.value = {
    id: '',
    parent: null,
    label: '',
    value: '',
  };
  dialogParentId.value = null;
}

const addRandomItem = async () => {
  try {
    isProcessing.value = true;
    
    const adjectives = ['Важный', 'Срочный', 'Тестовый', 'Основной', 'Дополнительный'];
    const nouns = ['Задача', 'Проект', 'Элемент', 'Узел', 'Объект'];
    const randomId = `random_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    const availableParents = allItems.value.filter(item => store.hasChildren(item.id) || item.parent === null);
    const randomParent = availableParents.length > 0 
      ? availableParents[Math.floor(Math.random() * availableParents.length)].id
      : null;
    
    const newItem: TreeItem = {
      id: randomId,
      parent: randomParent,
      label: `${adjectives[Math.floor(Math.random() * adjectives.length)]} ${nouns[Math.floor(Math.random() * nouns.length)]} ${Math.floor(Math.random() * 100)}`,
      value: `value_${Math.floor(Math.random() * 1000)}`,
      randomField: Math.random().toString(36).substring(7),
    };
    
    await addItem(newItem);
    showNotification('Случайный элемент добавлен', 'success');
    
  } catch (error: any) {
    showNotification(`Ошибка: ${error.message}`, 'error');
  } finally {
    isProcessing.value = false;
  }
};

const exportToJSON = () => {
  try {
    const data = exportTree();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tree-data-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showNotification('Данные успешно экспортированы', 'success');
  } catch (error: any) {
    showNotification(`Ошибка экспорта: ${error.message}`, 'error');
  }
};

const importFromJSON = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  if (!input.files?.length) return;
  
  try {
    isProcessing.value = true;
    const file = input.files[0];
    const text = await file.text();
    const data = JSON.parse(text);
    
    if (!Array.isArray(data)) {
      throw new Error('Неверный формат данных');
    }
    
    importTree(data);
    showNotification('Данные успешно импортированы', 'success');
    
    input.value = '';
    
  } catch (error: any) {
    showNotification(`Ошибка импорта: ${error.message}`, 'error');
  } finally {
    isProcessing.value = false;
  }
};

const refreshGrid = () => {
  if (gridApi.value) {
    gridApi.value.refreshCells();
    gridApi.value.expandAll();
  }
};

const showNotification = (message: string, type: 'success' | 'error') => {
  notification.value = { message, type };

  setTimeout(() => {
    if (notification.value.message === message) {
      clearNotification();
    }
  }, 5000);
};

const clearNotification = () => {
  notification.value.message = '';
};

onMounted(async () => {
  try {
    isProcessing.value = true;
    initialize(initialItems);
    gridReadyToRender.value = true;
    await nextTick();
    showNotification('Дерево успешно инициализировано', 'success');
  } catch (error: any) {
    showNotification(`Ошибка инициализации: ${error.message}`, 'error');
  } finally {
    isProcessing.value = false;
  }
});

watch(
  () => store.version,
  () => {
    if (gridApi.value) {
      gridApi.value.refreshClientSideRowModel('filter');
    }
  }
);
</script>

<style scoped>
.tree-store-view {
  padding: 20px;
  height: 100vh;
  display: flex;
  flex-direction: column;
  gap: 16px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  min-height: 100vh;
}

/* Шапка */
.header {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}

.header h1 {
  margin: 0 0 16px 0;
  color: #2d3748;
  font-size: 28px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.stats-bar {
  display: flex;
  gap: 24px;
  flex-wrap: wrap;
}

.stat-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.stat-label {
  font-size: 12px;
  color: #718096;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.stat-value {
  font-size: 20px;
  font-weight: bold;
  color: #4a5568;
}

/* Панель управления */
.controls-panel {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 12px;
  padding: 16px 20px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  flex-wrap: wrap;
  gap: 12px;
}

.controls-left {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
}

.controls-right {
  display: flex;
  gap: 12px;
  align-items: center;
}

/* Кнопки */
.btn {
  padding: 10px 20px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: all 0.3s ease;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.btn-primary:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 6px 12px rgba(102, 126, 234, 0.3);
}

.btn-secondary {
  background: #48bb78;
  color: white;
}

.btn-secondary:hover:not(:disabled) {
  background: #38a169;
  transform: translateY(-2px);
}

.btn-outline {
  background: transparent;
  border: 2px solid #667eea;
  color: #667eea;
}

.btn-outline:hover:not(:disabled) {
  background: #667eea;
  color: white;
}

.btn-danger {
  background: #f56565;
  color: white;
}

.btn-danger:hover:not(:disabled) {
  background: #e53e3e;
  transform: translateY(-2px);
}

.btn-edit {
  background: #ed8936;
  color: white;
}

.btn-edit:hover:not(:disabled) {
  background: #dd6b20;
}

.btn-icon {
  padding: 8px;
  min-width: 40px;
  justify-content: center;
}

.btn-sm {
  padding: 6px 12px;
  font-size: 12px;
}

.icon {
  font-size: 16px;
}

/* Поле поиска */
.search-box {
  position: relative;
}

.search-input {
  padding: 10px 40px 10px 16px;
  border: 2px solid #e2e8f0;
  border-radius: 8px;
  font-size: 14px;
  width: 300px;
  transition: border-color 0.3s ease;
}

.search-input:focus {
  outline: none;
  border-color: #667eea;
}

.search-icon {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: #a0aec0;
}

/* Информация о выбранном элементе */
.selection-info {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}

.selection-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.selection-header h3 {
  margin: 0;
  color: #2d3748;
}

.selection-actions {
  display: flex;
  gap: 8px;
}

.selection-details {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
  padding: 16px;
  background: #f7fafc;
  border-radius: 8px;
}

.detail-item {
  padding: 8px;
}

.detail-item strong {
  color: #4a5568;
  margin-right: 8px;
}

.breadcrumbs {
  color: #667eea;
  font-weight: 500;
}

/* Контейнер таблицы */
.ag-grid-container {
  flex: 1;
  min-height: 0;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}

/* Загрузка файлов */
.file-upload {
  position: relative;
  overflow: hidden;
}

.file-upload input {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}

/* Модальные окна */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  padding: 30px;
  border-radius: 12px;
  min-width: 400px;
  max-width: 500px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
}

.modal-content h3 {
  margin: 0 0 16px 0;
  color: #2d3748;
}

.modal-actions {
  display: flex;
  gap: 12px;
  margin-top: 24px;
  justify-content: flex-end;
}

/* Уведомления */
.notification {
  position: fixed;
  bottom: 24px;
  right: 24px;
  padding: 16px 20px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  gap: 12px;
  z-index: 1001;
  animation: slideIn 0.3s ease;
  max-width: 400px;
}

.notification.success {
  background: linear-gradient(135deg, #48bb78 0%, #38a169 100%);
  color: white;
}

.notification.error {
  background: linear-gradient(135deg, #f56565 0%, #e53e3e 100%);
  color: white;
}

.notification-icon {
  font-size: 20px;
}

.notification-text {
  flex: 1;
}

.notification-close {
  background: none;
  border: none;
  color: white;
  font-size: 24px;
  cursor: pointer;
  padding: 0;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Анимации */
.slide-fade-enter-active,
.slide-fade-leave-active {
  transition: all 0.3s ease;
}

.slide-fade-enter-from,
.slide-fade-leave-to {
  transform: translateX(100%);
  opacity: 0;
}

@keyframes slideIn {
  from {
    transform: translateX(100%);
    opacity: 0;
  }
  to {
    transform: translateX(0);
    opacity: 1;
  }
}

/* Стили для ячеек таблицы */
:deep(.ag-theme-alpine-dark) {
  --ag-background-color: rgba(255, 255, 255, 0.98);
  --ag-foreground-color: #2d3748;
  --ag-header-background-color: #f7fafc;
  --ag-header-foreground-color: #4a5568;
  --ag-border-color: #e2e8f0;
}

:deep(.row-number-cell) {
  font-weight: bold;
  color: #667eea;
}

:deep(.id-cell) {
  font-family: 'Courier New', monospace;
  color: #4a5568;
}

:deep(.label-cell) {
  font-weight: 500;
}

:deep(.group-cell) {
  color: #48bb78;
  font-weight: bold;
}

:deep(.element-cell) {
  color: #ed8936;
}

:deep(.children-count-cell) {
  text-align: center;
  font-weight: bold;
}

:deep(.tree-cell) {
  display: flex;
  align-items: center;
}

:deep(.tree-icon) {
  margin-right: 8px;
}

:deep(.tree-label) {
  font-weight: 500;
}

:deep(.action-buttons) {
  display: flex;
  gap: 4px;
  justify-content: center;
}

:deep(.action-buttons button) {
  padding: 4px 8px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.2s ease;
}

:deep(.action-buttons button:hover) {
  transform: scale(1.1);
}

/* Адаптивность */
@media (max-width: 1024px) {
  .controls-panel {
    flex-direction: column;
    align-items: stretch;
  }
  
  .controls-left,
  .controls-right {
    width: 100%;
  }
  
  .search-input {
    width: 100%;
  }
  
  .selection-header {
    flex-direction: column;
    gap: 12px;
    align-items: flex-start;
  }
  
  .selection-actions {
    width: 100%;
    justify-content: flex-start;
  }
  
  .modal-content {
    min-width: 90%;
    margin: 0 20px;
  }
}

@media (max-width: 768px) {
  .stats-bar {
    flex-direction: column;
    gap: 12px;
  }
  
  .controls-left {
    flex-direction: column;
    align-items: stretch;
  }
  
  .btn {
    width: 100%;
    justify-content: center;
  }
  
  .selection-details {
    grid-template-columns: 1fr;
  }
}
</style>