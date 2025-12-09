<template>
  <TreeStoreView />
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import TreeStoreView from './components/TreeStoreView.vue';
import { ModuleRegistry, AllCommunityModule } from 'ag-grid-community';
import { TreeDataModule } from 'ag-grid-enterprise';

ModuleRegistry.registerModules([ AllCommunityModule, TreeDataModule ]);

export default defineComponent({
  name: 'App',
  components: {
    TreeStoreView
  }
});
</script>

<style lang="scss">
#app {
  font-family: Avenir, Helvetica, Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-align: center;
  color: #2c3e50;
}
</style>
