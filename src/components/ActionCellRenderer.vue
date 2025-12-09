<template>
  <div class="action-buttons" v-if="row">
    <button class="btn-primary" @click.stop="add">➕</button>
    <button class="btn-edit" @click.stop="edit">✏️</button>
    <button class="btn-danger" @click.stop="del">🗑️</button>
  </div>
</template>

<script setup lang="ts">
import { defineProps, computed } from 'vue'

const props = defineProps<{ params: any }>()

const row = computed(() => props.params?.data ?? null)

const edit = () => props.params?.context?.editItem(row.value.id)
const del = () => props.params?.context?.deleteItem(row.value.id)
const add = () => props.params?.context?.addChild(row.value.id)
</script>
