<template>
  <div class="dialog-overlay" @click.self="$emit('cancel')">
    <div class="dialog-content">
      <h3>{{ title }}</h3>
      <form @submit.prevent="$emit('save', localItem)">
        <div class="form-group">
          <label>ID:</label>
          <input v-model="localItem.id" :disabled="isEditMode" required />
        </div>
        <div class="form-group">
          <label>Родительский ID:</label>
          <select v-model="localItem.parent">
            <option :value="null">null (корень)</option>
            <option v-for="item in allItems" :key="item.id" :value="item.id">
              {{ item.id }} - {{ item.label }}
            </option>
          </select>
        </div>
        <div class="form-group">
          <label>Название:</label>
          <input v-model="localItem.label" required />
        </div>
        <div class="dialog-actions">
          <button type="button" @click="$emit('cancel')" class="btn btn-secondary">
            Отмена
          </button>
          <button type="submit" class="btn btn-primary">
            {{ isEditMode ? 'Обновить' : 'Добавить' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, computed, defineProps, defineEmits } from 'vue';
import type { TreeItem } from '../types/tree-store';

const props = defineProps<{
  item: TreeItem;
  isEditMode: boolean;
  allItems: TreeItem[];
}>();

const emit = defineEmits<{
  save: [item: TreeItem];
  cancel: [];
}>();

const localItem = ref({ ...props.item });

watch(() => props.item, (newItem) => {
  localItem.value = { ...newItem };
}, { deep: true });

const title = computed(() =>
  props.isEditMode ? 'Редактировать элемент' : 'Добавить новый элемент'
);
</script>